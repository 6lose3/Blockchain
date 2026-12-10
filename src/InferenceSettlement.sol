// SPDX-License-Identifier: UNLICENSED
pragma solidity 0.8.30;

import {IInferenceVerifier} from "./IInferenceVerifier.sol";

contract InferenceSettlement {
    enum Status {
        Missing,
        Open,
        Fulfilled,
        Refunded
    }

    struct Model {
        bytes32 specDigest;
        IInferenceVerifier verifier;
    }

    struct Order {
        address user;
        uint64 deadline;
        Status status;
        address provider;
        bytes32 modelId;
        bytes32 inputCommitment;
        uint256 amount;
    }

    mapping(bytes32 modelId => Model) public models;
    mapping(bytes32 orderId => Order) public orders;
    mapping(address account => uint256 amount) public balances;

    error InvalidVerifier(address verifier);
    error UnknownModel(bytes32 modelId);
    error InvalidProvider();
    error EmptyPayment();
    error InvalidDeadline(uint64 deadline);
    error DuplicateOrder(bytes32 orderId);
    error OrderNotOpen(bytes32 orderId);
    error UnauthorizedProvider(address caller);
    error OrderExpired(bytes32 orderId);
    error OrderNotExpired(bytes32 orderId);
    error InvalidProof(bytes32 orderId);
    error InvalidRecipient();
    error NothingToWithdraw();
    error WithdrawalFailed();

    event ModelRegistered(bytes32 indexed modelId, bytes32 indexed specDigest, address indexed verifier);
    event OrderOpened(
        bytes32 indexed orderId,
        address indexed user,
        address indexed provider,
        bytes32 modelId,
        bytes32 inputCommitment,
        uint64 deadline,
        uint256 amount
    );
    event OrderFulfilled(bytes32 indexed orderId, bytes output);
    event OrderRefunded(bytes32 indexed orderId);
    event Withdrawal(address indexed account, address indexed recipient, uint256 amount);

    function registerModel(bytes32 specDigest, IInferenceVerifier verifier) external returns (bytes32 modelId) {
        modelId = keccak256(abi.encode(specDigest, address(verifier)));
        if (address(models[modelId].verifier) == address(0)) {
            if (address(verifier).code.length == 0) revert InvalidVerifier(address(verifier));
            models[modelId] = Model({specDigest: specDigest, verifier: verifier});
            emit ModelRegistered(modelId, specDigest, address(verifier));
        }
    }

    function openOrder(address provider, bytes32 modelId, bytes32 inputCommitment, uint64 deadline, bytes32 nonce)
        external
        payable
        returns (bytes32 orderId)
    {
        if (provider == address(0)) revert InvalidProvider();
        if (address(models[modelId].verifier) == address(0)) revert UnknownModel(modelId);
        if (msg.value == 0) revert EmptyPayment();
        if (deadline <= block.timestamp) revert InvalidDeadline(deadline);

        orderId = keccak256(
            abi.encode(block.chainid, address(this), msg.sender, provider, modelId, inputCommitment, deadline, msg.value, nonce)
        );
        if (orders[orderId].status != Status.Missing) revert DuplicateOrder(orderId);

        orders[orderId] = Order({
            user: msg.sender,
            deadline: deadline,
            status: Status.Open,
            provider: provider,
            modelId: modelId,
            inputCommitment: inputCommitment,
            amount: msg.value
        });
        emit OrderOpened(orderId, msg.sender, provider, modelId, inputCommitment, deadline, msg.value);
    }

    function fulfill(bytes32 orderId, bytes calldata output, bytes calldata proof) external {
        Order storage order = orders[orderId];
        if (order.status != Status.Open) revert OrderNotOpen(orderId);
        if (msg.sender != order.provider) revert UnauthorizedProvider(msg.sender);
        if (block.timestamp >= order.deadline) revert OrderExpired(orderId);

        IInferenceVerifier verifier = models[order.modelId].verifier;
        if (!verifier.verify(orderId, order.inputCommitment, output, proof)) revert InvalidProof(orderId);

        order.status = Status.Fulfilled;
        balances[order.provider] += order.amount;
        emit OrderFulfilled(orderId, output);
    }

    function refund(bytes32 orderId) external {
        Order storage order = orders[orderId];
        if (order.status != Status.Open) revert OrderNotOpen(orderId);
        if (block.timestamp < order.deadline) revert OrderNotExpired(orderId);

        order.status = Status.Refunded;
        balances[order.user] += order.amount;
        emit OrderRefunded(orderId);
    }

    function withdraw(address payable recipient) external {
        if (recipient == address(0)) revert InvalidRecipient();
        uint256 amount = balances[msg.sender];
        if (amount == 0) revert NothingToWithdraw();

        balances[msg.sender] = 0;
        (bool sent,) = recipient.call{value: amount}("");
        if (!sent) revert WithdrawalFailed();
        emit Withdrawal(msg.sender, recipient, amount);
    }
}
