// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/**
 * @title CertificateRegistry
 * @notice ChainCert demo contract. Stores the SHA-256 hash of a certificate PDF
 *         plus essential metadata. The PDF itself is never stored on-chain.
 *
 * Only the contract owner (the institution's issuer wallet, i.e. the account that
 * deployed the contract) can issue or revoke certificates. Anyone can read/verify.
 * Revocation never deletes a record; it only flips the `isRevoked` flag.
 */
contract CertificateRegistry {
    struct Certificate {
        string certificateId;
        string studentName;
        string studentId;
        string courseName;
        string institutionName;
        string issueDate;
        bytes32 documentHash; // SHA-256 of the exact PDF bytes
        address issuerAddress;
        bool isRevoked;
        bool exists;
    }

    address public owner;

    mapping(bytes32 => Certificate) private certificates; // key = keccak256(certificateId)
    string[] private certificateIds; // insertion order, for listing
    uint256 private revokedCount;

    event CertificateIssued(
        string certificateId,
        bytes32 indexed idHash,
        bytes32 documentHash,
        address indexed issuer,
        uint256 timestamp
    );
    event CertificateRevoked(
        string certificateId,
        bytes32 indexed idHash,
        address indexed revokedBy,
        uint256 timestamp
    );

    error NotOwner();
    error EmptyField(string field);
    error InvalidHash();
    error DuplicateCertificate(string certificateId);
    error CertificateNotFound(string certificateId);
    error AlreadyRevoked(string certificateId);

    modifier onlyOwner() {
        if (msg.sender != owner) revert NotOwner();
        _;
    }

    constructor() {
        owner = msg.sender;
    }

    function _key(string memory id) private pure returns (bytes32) {
        return keccak256(bytes(id));
    }

    function _required(string memory value, string memory field) private pure {
        if (bytes(value).length == 0) revert EmptyField(field);
    }

    /// @notice Issue a new certificate. Reverts on duplicates, empty fields or a zero hash.
    function issueCertificate(
        string calldata certificateId,
        string calldata studentName,
        string calldata studentId,
        string calldata courseName,
        string calldata institutionName,
        string calldata issueDate,
        bytes32 documentHash
    ) external onlyOwner {
        _required(certificateId, "certificateId");
        _required(studentName, "studentName");
        _required(studentId, "studentId");
        _required(courseName, "courseName");
        _required(institutionName, "institutionName");
        _required(issueDate, "issueDate");
        if (documentHash == bytes32(0)) revert InvalidHash();

        Certificate storage c = certificates[_key(certificateId)];
        if (c.exists) revert DuplicateCertificate(certificateId);

        // Field-by-field writes (instead of one big struct literal) keep stack usage low.
        c.certificateId = certificateId;
        c.studentName = studentName;
        c.studentId = studentId;
        c.courseName = courseName;
        c.institutionName = institutionName;
        c.issueDate = issueDate;
        c.documentHash = documentHash;
        c.issuerAddress = msg.sender;
        c.isRevoked = false;
        c.exists = true;
        certificateIds.push(certificateId);

        emit CertificateIssued(certificateId, _key(certificateId), documentHash, msg.sender, block.timestamp);
    }

    /// @notice Check a certificate against a document hash. Never reverts for unknown IDs.
    /// @return exists       whether the certificate ID is on the blockchain
    /// @return isRevoked    whether the issuer revoked it
    /// @return hashMatches  whether `documentHash` equals the stored hash
    function verifyCertificate(string calldata certificateId, bytes32 documentHash)
        external
        view
        returns (bool exists, bool isRevoked, bool hashMatches)
    {
        Certificate storage c = certificates[_key(certificateId)];
        if (!c.exists) return (false, false, false);
        return (true, c.isRevoked, c.documentHash == documentHash);
    }

    /// @notice Read a full certificate record. Reverts if the ID is unknown.
    function getCertificate(string calldata certificateId) external view returns (Certificate memory) {
        Certificate storage c = certificates[_key(certificateId)];
        if (!c.exists) revert CertificateNotFound(certificateId);
        return c;
    }

    /// @notice Revoke a certificate. The record stays on-chain with isRevoked = true.
    function revokeCertificate(string calldata certificateId) external onlyOwner {
        bytes32 key = _key(certificateId);
        Certificate storage c = certificates[key];
        if (!c.exists) revert CertificateNotFound(certificateId);
        if (c.isRevoked) revert AlreadyRevoked(certificateId);

        c.isRevoked = true;
        revokedCount += 1;

        emit CertificateRevoked(certificateId, key, msg.sender, block.timestamp);
    }

    function getTotalCertificates() external view returns (uint256) {
        return certificateIds.length;
    }

    function getTotalRevoked() external view returns (uint256) {
        return revokedCount;
    }

    /// @notice Certificate ID at a given position (0 = oldest).
    function getCertificateIdAt(uint256 index) external view returns (string memory) {
        require(index < certificateIds.length, "Index out of range");
        return certificateIds[index];
    }
}
