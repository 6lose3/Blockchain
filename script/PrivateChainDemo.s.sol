// SPDX-License-Identifier: UNLICENSED
pragma solidity 0.8.30;

import {IInferenceVerifier} from "../src/IInferenceVerifier.sol";
import {InferenceSettlement} from "../src/InferenceSettlement.sol";

interface VmForDemo {
    function envUint(string calldata name) external view returns (uint256);
    function addr(uint256 privateKey) external pure returns (address);
    function startBroadcast(uint256 privateKey) external;
    function stopBroadcast() external;
}

/// @dev Local integration fixture. The witness is public and the computation is checked directly.
contract ExactDemoVerifier is IInferenceVerifier {
    uint256 private constant FIELD = 65_521;

    function verify(bytes32 orderId, bytes32 inputCommitment, bytes calldata output, bytes calldata witness)
        external
        pure
        returns (bool)
    {
        if (output.length != 32 || witness.length != 128) return false;
        (bytes32 witnessOrderId, uint256 x0, uint256 x1, bytes32 salt) = abi.decode(witness, (bytes32, uint256, uint256, bytes32));
        if (witnessOrderId != orderId || x0 >= FIELD || x1 >= FIELD) return false;
        if (keccak256(abi.encode(x0, x1, salt)) != inputCommitment) return false;
        return abi.decode(output, (uint256)) == (2 * x0 + x1) % FIELD;
    }
}

contract PrivateChainDemo {
    VmForDemo private constant VM = VmForDemo(address(uint160(uint256(keccak256("hevm cheat code")))));
    uint256 private constant TEST_PRICE = 0.01 ether;

    function run() external {
        uint256 userKey = VM.envUint("INFERENCE_USER_KEY");
        uint256 providerKey = VM.envUint("INFERENCE_PROVIDER_KEY");
        address payable provider = payable(VM.addr(providerKey));

        VM.startBroadcast(VM.envUint("INFERENCE_DEPLOYER_KEY"));
        InferenceSettlement settlement = new InferenceSettlement();
        ExactDemoVerifier verifier = new ExactDemoVerifier();
        bytes32 modelId = settlement.registerModel(keccak256("demo: (2*x0+x1) mod 65521, abi uint256"), verifier);
        VM.stopBroadcast();

        demonstrateOrder(settlement, modelId, userKey, providerKey, provider);
    }

    function demonstrateOrder(
        InferenceSettlement settlement, bytes32 modelId, uint256 userKey, uint256 providerKey, address payable provider
    ) private {
        uint256 x0 = 2;
        uint256 x1 = 3;
        bytes32 salt = keccak256(abi.encode(address(settlement), VM.addr(userKey)));
        bytes32 inputCommitment = keccak256(abi.encode(x0, x1, salt));

        VM.startBroadcast(userKey);
        bytes32 orderId = settlement.openOrder{value: TEST_PRICE}(
            provider, modelId, inputCommitment, uint64(block.timestamp + 30 minutes), bytes32(uint256(1))
        );
        VM.stopBroadcast();

        VM.startBroadcast(providerKey);
        settlement.fulfill(orderId, abi.encode(uint256(7)), abi.encode(orderId, x0, x1, salt));
        settlement.withdraw(provider);
        VM.stopBroadcast();
    }
}
