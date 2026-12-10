// SPDX-License-Identifier: UNLICENSED
pragma solidity 0.8.30;

/// @notice Verifies the proof for one fixed model version and its documented encoding.
interface IInferenceVerifier {
    /// @dev The proof must bind all three public values to the model's computation.
    function verify(bytes32 orderId, bytes32 inputCommitment, bytes calldata output, bytes calldata proof)
        external
        view
        returns (bool);
}
