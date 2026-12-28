// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/access/extensions/AccessControlEnumerable.sol";

/// @title DiplomaRegistry - registre d'attestations (aucune donnee personnelle on-chain)
contract DiplomaRegistry is AccessControlEnumerable {
    bytes32 public constant ISSUER_ROLE = keccak256("ISSUER_ROLE");
    uint256 public constant MAX_BATCH = 50;
    uint256 public constant MAX_REASON = 200;
    uint256 public constant MAX_PROGRAM = 64;

    error ProgramTooLong();

    uint256 public totalIssued;
    uint256 public totalRevoked;
    uint256 public totalReplaced;

    struct Diploma {
        address issuer;
        uint64 issuedAt;
        bool revoked;
        string cid;
        bytes32 refKey;
        bytes32 replacedBy;
        string reason;
    }

    mapping(bytes32 => Diploma) private diplomas;
    mapping(bytes32 => bytes32) private refToHash; // refKey -> hash de l'attestation en vigueur

    event DiplomaIssued(bytes32 indexed hash, address indexed issuer, string cid, string program);
    event DiplomaRevoked(bytes32 indexed hash, address indexed by, string reason);
    event DiplomaReplaced(bytes32 indexed oldHash, bytes32 indexed newHash, address indexed by, string reason);

    error AlreadyIssued();
    error NotFound();
    error AlreadyRevoked();
    error AlreadyReplaced();
    error NotAllowed();
    error ReferenceAlreadyUsed();
    error ReasonRequired();
    error ReasonTooLong();
    error LengthMismatch();
    error EmptyBatch();
    error BatchTooLarge();

    constructor(address admin) {
        _grantRole(DEFAULT_ADMIN_ROLE, admin);
        _grantRole(ISSUER_ROLE, admin);
    }

    // ---------- Emission ----------

    function issue(bytes32 hash, bytes32 refKey, string calldata cid, string calldata program)
        external onlyRole(ISSUER_ROLE)
    {
        _issue(hash, refKey, cid, program);
    }

    function issueBatch(
        bytes32[] calldata hashes,
        bytes32[] calldata refKeys,
        string[] calldata cids,
        string[] calldata programs
    ) external onlyRole(ISSUER_ROLE) {
        uint256 n = hashes.length;
        if (n == 0) revert EmptyBatch();
        if (n > MAX_BATCH) revert BatchTooLarge();
        if (refKeys.length != n || cids.length != n || programs.length != n) revert LengthMismatch();
        for (uint256 i; i < n; ++i) _issue(hashes[i], refKeys[i], cids[i], programs[i]);
    }

    // ---------- Revocation et correction ----------

    /// @notice Revocation par l'emetteur d'origine ou par un admin, avec motif public
    function revoke(bytes32 hash, string calldata reason) external {
        Diploma storage d = diplomas[hash];
        if (d.issuedAt == 0) revert NotFound();
        if (d.revoked) revert AlreadyRevoked();
        if (msg.sender != d.issuer && !hasRole(DEFAULT_ADMIN_ROLE, msg.sender)) revert NotAllowed();
        _checkReason(reason);
        d.revoked = true;
        d.reason = reason;
        ++totalRevoked;
        emit DiplomaRevoked(hash, msg.sender, reason);
    }

    /// @notice Correction : revoque l'ancienne (si besoin) et emet la nouvelle sur la meme reference
    function replace(
        bytes32 oldHash,
        bytes32 newHash,
        string calldata reason,
        string calldata cid,
        string calldata program
    ) external onlyRole(DEFAULT_ADMIN_ROLE) {
        Diploma storage o = diplomas[oldHash];
        if (o.issuedAt == 0) revert NotFound();
        if (o.replacedBy != bytes32(0)) revert AlreadyReplaced();
        if (diplomas[newHash].issuedAt != 0) revert AlreadyIssued();
        _checkReason(reason);
        if (!o.revoked) {
            o.revoked = true;
            o.reason = reason;
            ++totalRevoked;
            emit DiplomaRevoked(oldHash, msg.sender, reason);
        }
        o.replacedBy = newHash;
        ++totalReplaced;
        _store(newHash, o.refKey, cid, program);
        emit DiplomaReplaced(oldHash, newHash, msg.sender, reason);
    }

    // ---------- Lecture publique ----------

    function refStatus(bytes32 refKey) external view returns (bool used, bool revoked) {
        bytes32 h = refToHash[refKey];
        if (h == bytes32(0)) return (false, false);
        return (true, diplomas[h].revoked);
    }

    function verify(bytes32 hash)
        external
        view
        returns (bool exists, bool revoked, address issuer, uint64 issuedAt, string memory cid)
    {
        Diploma storage d = diplomas[hash];
        return (d.issuedAt != 0, d.revoked, d.issuer, d.issuedAt, d.cid);
    }

    function statusOf(bytes32 hash)
        external
        view
        returns (bool exists, bool revoked, bytes32 replacedBy, string memory reason)
    {
        Diploma storage d = diplomas[hash];
        return (d.issuedAt != 0, d.revoked, d.replacedBy, d.reason);
    }

    // ---------- Interne ----------

    function _issue(bytes32 hash, bytes32 refKey, string calldata cid, string calldata program) internal {
        if (diplomas[hash].issuedAt != 0) revert AlreadyIssued();
        if (refToHash[refKey] != bytes32(0)) revert ReferenceAlreadyUsed();
        _store(hash, refKey, cid, program);
    }

    /// @dev Point unique d'ecriture d'une attestation : le compteur est incremente ici
    function _store(bytes32 hash, bytes32 refKey, string calldata cid, string calldata program) internal {
        if (bytes(program).length > MAX_PROGRAM) revert ProgramTooLong();
        ++totalIssued;
        Diploma storage d = diplomas[hash];
        d.issuer = msg.sender;
        d.issuedAt = uint64(block.timestamp);
        d.cid = cid;
        d.refKey = refKey;
        refToHash[refKey] = hash;
        emit DiplomaIssued(hash, msg.sender, cid, program);
    }

    function _checkReason(string calldata reason) internal pure {
        uint256 n = bytes(reason).length;
        if (n == 0) revert ReasonRequired();
        if (n > MAX_REASON) revert ReasonTooLong();
    }
}