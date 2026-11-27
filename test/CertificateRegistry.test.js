const { expect } = require("chai");
const { ethers } = require("hardhat");
const { loadFixture } = require("@nomicfoundation/hardhat-toolbox/network-helpers");

const sha256Hex = (text) => ethers.sha256(ethers.toUtf8Bytes(text)); // 0x + 64 hex chars (bytes32)

describe("CertificateRegistry", function () {
  async function deployFixture() {
    const [owner, stranger] = await ethers.getSigners();
    const Registry = await ethers.getContractFactory("CertificateRegistry");
    const registry = await Registry.deploy();
    await registry.waitForDeployment();

    const hash = sha256Hex("original certificate pdf bytes");
    const args = [
      "CC-2026-AAAA1111",
      "Aarav Mehta",
      "STU-1001",
      "B.Tech Computer Science",
      "Northbridge Institute of Technology",
      "2026-05-30",
      hash,
    ];
    return { registry, owner, stranger, hash, args };
  }

  describe("issuing", function () {
    it("issues a certificate and emits CertificateIssued", async function () {
      const { registry, owner, args, hash } = await loadFixture(deployFixture);
      await expect(registry.issueCertificate(...args))
        .to.emit(registry, "CertificateIssued")
        .withArgs(args[0], ethers.keccak256(ethers.toUtf8Bytes(args[0])), hash, owner.address, (ts) => ts > 0n);
      expect(await registry.getTotalCertificates()).to.equal(1n);
    });

    it("rejects duplicate certificate IDs", async function () {
      const { registry, args } = await loadFixture(deployFixture);
      await registry.issueCertificate(...args);
      await expect(registry.issueCertificate(...args)).to.be.revertedWithCustomError(
        registry,
        "DuplicateCertificate"
      );
      expect(await registry.getTotalCertificates()).to.equal(1n);
    });

    it("rejects issuance from a non-owner", async function () {
      const { registry, stranger, args } = await loadFixture(deployFixture);
      await expect(registry.connect(stranger).issueCertificate(...args)).to.be.revertedWithCustomError(
        registry,
        "NotOwner"
      );
    });
  });

  describe("invalid inputs", function () {
    const fields = ["certificateId", "studentName", "studentId", "courseName", "institutionName", "issueDate"];

    fields.forEach((field, i) => {
      it(`rejects an empty ${field}`, async function () {
        const { registry, args } = await loadFixture(deployFixture);
        const bad = [...args];
        bad[i] = "";
        await expect(registry.issueCertificate(...bad))
          .to.be.revertedWithCustomError(registry, "EmptyField")
          .withArgs(field);
      });
    });

    it("rejects a zero document hash", async function () {
      const { registry, args } = await loadFixture(deployFixture);
      const bad = [...args];
      bad[6] = ethers.ZeroHash;
      await expect(registry.issueCertificate(...bad)).to.be.revertedWithCustomError(registry, "InvalidHash");
    });
  });

  describe("retrieval", function () {
    it("returns the stored certificate with the issuer address", async function () {
      const { registry, owner, args, hash } = await loadFixture(deployFixture);
      await registry.issueCertificate(...args);
      const c = await registry.getCertificate(args[0]);
      expect(c.certificateId).to.equal(args[0]);
      expect(c.studentName).to.equal("Aarav Mehta");
      expect(c.studentId).to.equal("STU-1001");
      expect(c.courseName).to.equal("B.Tech Computer Science");
      expect(c.institutionName).to.equal("Northbridge Institute of Technology");
      expect(c.issueDate).to.equal("2026-05-30");
      expect(c.documentHash).to.equal(hash);
      expect(c.issuerAddress).to.equal(owner.address);
      expect(c.isRevoked).to.equal(false);
      expect(c.exists).to.equal(true);
    });

    it("reverts getCertificate for an unknown ID", async function () {
      const { registry } = await loadFixture(deployFixture);
      await expect(registry.getCertificate("CC-NOPE")).to.be.revertedWithCustomError(
        registry,
        "CertificateNotFound"
      );
    });

    it("verifyCertificate reports not-found without reverting", async function () {
      const { registry, hash } = await loadFixture(deployFixture);
      const [exists, isRevoked, hashMatches] = await registry.verifyCertificate("CC-NOPE", hash);
      expect([exists, isRevoked, hashMatches]).to.deep.equal([false, false, false]);
    });

    it("verifyCertificate detects a matching and a tampered hash", async function () {
      const { registry, args, hash } = await loadFixture(deployFixture);
      await registry.issueCertificate(...args);

      let [exists, isRevoked, hashMatches] = await registry.verifyCertificate(args[0], hash);
      expect([exists, isRevoked, hashMatches]).to.deep.equal([true, false, true]);

      const tampered = sha256Hex("original certificate pdf bytes."); // one extra character
      [exists, isRevoked, hashMatches] = await registry.verifyCertificate(args[0], tampered);
      expect([exists, isRevoked, hashMatches]).to.deep.equal([true, false, false]);
    });

    it("lists certificate IDs in issuance order", async function () {
      const { registry, args } = await loadFixture(deployFixture);
      await registry.issueCertificate(...args);
      const second = [...args];
      second[0] = "CC-2026-BBBB2222";
      await registry.issueCertificate(...second);
      expect(await registry.getCertificateIdAt(0)).to.equal("CC-2026-AAAA1111");
      expect(await registry.getCertificateIdAt(1)).to.equal("CC-2026-BBBB2222");
      await expect(registry.getCertificateIdAt(2)).to.be.revertedWith("Index out of range");
    });
  });

  describe("revocation", function () {
    it("revokes a certificate, keeps the record and emits CertificateRevoked", async function () {
      const { registry, owner, args } = await loadFixture(deployFixture);
      await registry.issueCertificate(...args);
      await expect(registry.revokeCertificate(args[0]))
        .to.emit(registry, "CertificateRevoked")
        .withArgs(args[0], ethers.keccak256(ethers.toUtf8Bytes(args[0])), owner.address, (ts) => ts > 0n);

      const c = await registry.getCertificate(args[0]);
      expect(c.isRevoked).to.equal(true);
      expect(c.exists).to.equal(true);
      expect(c.studentName).to.equal("Aarav Mehta"); // record is NOT deleted
      expect(await registry.getTotalCertificates()).to.equal(1n);
      expect(await registry.getTotalRevoked()).to.equal(1n);
    });

    it("verifyCertificate reports revoked", async function () {
      const { registry, args, hash } = await loadFixture(deployFixture);
      await registry.issueCertificate(...args);
      await registry.revokeCertificate(args[0]);
      const [exists, isRevoked] = await registry.verifyCertificate(args[0], hash);
      expect(exists).to.equal(true);
      expect(isRevoked).to.equal(true);
    });

    it("rejects unauthorized revocation", async function () {
      const { registry, stranger, args } = await loadFixture(deployFixture);
      await registry.issueCertificate(...args);
      await expect(registry.connect(stranger).revokeCertificate(args[0])).to.be.revertedWithCustomError(
        registry,
        "NotOwner"
      );
      expect((await registry.getCertificate(args[0])).isRevoked).to.equal(false);
    });

    it("rejects revoking an unknown certificate", async function () {
      const { registry } = await loadFixture(deployFixture);
      await expect(registry.revokeCertificate("CC-NOPE")).to.be.revertedWithCustomError(
        registry,
        "CertificateNotFound"
      );
    });

    it("rejects revoking twice", async function () {
      const { registry, args } = await loadFixture(deployFixture);
      await registry.issueCertificate(...args);
      await registry.revokeCertificate(args[0]);
      await expect(registry.revokeCertificate(args[0])).to.be.revertedWithCustomError(
        registry,
        "AlreadyRevoked"
      );
    });
  });
});
