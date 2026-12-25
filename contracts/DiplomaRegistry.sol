// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/access/AccessControl.sol";

/// @title DiplomaRegistry - registre d'attestations (aucune donnee personnelle on-chain)
/// @dev On stocke uniquement le hash (keccak256 des donnees + sel secret) et le CID IPFS chiffre.
contract DiplomaRegistry is AccessControl {
    bytes32 public constant ISSUER_ROLE = keccak256("ISSUER_ROLE");

    mapping(bytes32 => bytes32) private refToHash; // refKey -> hash de l'attestation
    error ReferenceAlreadyUsed();

    struct Diploma {
        address issuer;
        uint64 issuedAt;
        bool revoked;
        string cid; // document chiffre sur IPFS
    }

    mapping(bytes32 => Diploma) private diplomas;

    event DiplomaIssued(bytes32 indexed hash, address indexed issuer, string cid);
    event DiplomaRevoked(bytes32 indexed hash, address indexed by);

    error AlreadyIssued();
    error NotFound();
    error AlreadyRevoked();
    error NotAllowed();

    constructor(address admin) {
        _grantRole(DEFAULT_ADMIN_ROLE, admin);
        _grantRole(ISSUER_ROLE, admin);
    }

    function issue(bytes32 hash, bytes32 refKey, string calldata cid) external onlyRole(ISSUER_ROLE) {
        _issue(hash, refKey, cid);
    }

    /// @notice Emission atomique : si une ligne echoue, tout le lot est annule
    function issueBatch(
        bytes32[] calldata hashes,
        bytes32[] calldata refKeys,
        string[] calldata cids
    ) external onlyRole(ISSUER_ROLE) {
        uint256 n = hashes.length;
        if (n == 0) revert EmptyBatch();
        if (n > MAX_BATCH) revert BatchTooLarge();
        if (refKeys.length != n || cids.length != n) revert LengthMismatch();
        for (uint256 i; i < n; ++i) _issue(hashes[i], refKeys[i], cids[i]);
    }

    function _issue(bytes32 hash, bytes32 refKey, string calldata cid) internal {
        if (diplomas[hash].issuedAt != 0) revert AlreadyIssued();
        if (refToHash[refKey] != bytes32(0)) revert ReferenceAlreadyUsed();
        diplomas[hash] = Diploma(msg.sender, uint64(block.timestamp), false, cid);
        refToHash[refKey] = hash;
        emit DiplomaIssued(hash, msg.sender, cid);
    }

    /// @notice Etat d'une reference (lecture publique, sans donnee personnelle)
    function refStatus(bytes32 refKey) external view returns (bool used, bool revoked) {
        bytes32 h = refToHash[refKey];
        if (h == bytes32(0)) return (false, false);
        return (true, diplomas[h].revoked);
    }

    /// @notice Revocation par l'emetteur d'origine ou par un admin
    function revoke(bytes32 hash) external {
        Diploma storage d = diplomas[hash];
        if (d.issuedAt == 0) revert NotFound();
        if (d.revoked) revert AlreadyRevoked();
        if (msg.sender != d.issuer && !hasRole(DEFAULT_ADMIN_ROLE, msg.sender)) revert NotAllowed();
        d.revoked = true;
        emit DiplomaRevoked(hash, msg.sender);
    }

    /// @notice Verification publique (lecture gratuite)
    function verify(bytes32 hash)
        external
        view
        returns (bool exists, bool revoked, address issuer, uint64 issuedAt, string memory cid)
    {
        Diploma storage d = diplomas[hash];
        return (d.issuedAt != 0, d.revoked, d.issuer, d.issuedAt, d.cid);
    }

    uint256 public constant MAX_BATCH = 50;
    error LengthMismatch();
    error EmptyBatch();
    error BatchTooLarge();
}
