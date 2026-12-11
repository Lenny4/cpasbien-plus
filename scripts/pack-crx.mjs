// Packs a zip into a signed CRX3 file (the format Chrome installs), without dependency.
//
//   node scripts/pack-crx.mjs <extension.zip> <private-key.pem> <out.crx>
//
// CRX3 layout: "Cr24" | uint32 version (3) | uint32 header size | CrxFileHeader (protobuf) | zip
//   CrxFileHeader   { repeated AsymmetricKeyProof sha256_with_rsa = 2; bytes signed_header_data = 10000; }
//   AsymmetricKeyProof { bytes public_key = 1; bytes signature = 2; }
//   SignedData      { bytes crx_id = 1; }   (crx_id = first 16 bytes of sha256(public key))
// Signature (RSA-SHA256) over: "CRX3 SignedData\0" | uint32 LE len(signed_header_data) | signed_header_data | zip
import { createHash, createPrivateKey, createPublicKey, sign } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";

function varint(n) {
  const out = [];
  while (n > 0x7f) {
    out.push((n & 0x7f) | 0x80);
    n = Math.floor(n / 128);
  }
  out.push(n);
  return Buffer.from(out);
}
function bytesField(field, buf) {
  return Buffer.concat([varint((field << 3) | 2), varint(buf.length), buf]);
}
function uint32le(n) {
  const b = Buffer.alloc(4);
  b.writeUInt32LE(n);
  return b;
}

export function extensionId(publicKeyDer) {
  return [...createHash("sha256").update(publicKeyDer).digest("hex").slice(0, 32)]
    .map((c) => String.fromCharCode(97 + parseInt(c, 16)))
    .join("");
}

export function packCrx(zip, pem) {
  const privateKey = createPrivateKey(pem);
  const publicKey = createPublicKey(privateKey).export({ type: "spki", format: "der" });
  const crxId = createHash("sha256").update(publicKey).digest().subarray(0, 16);
  const signedHeaderData = bytesField(1, crxId);
  const toSign = Buffer.concat([Buffer.from("CRX3 SignedData\x00", "binary"), uint32le(signedHeaderData.length), signedHeaderData, zip]);
  const signature = sign("sha256", toSign, privateKey);
  const proof = Buffer.concat([bytesField(1, publicKey), bytesField(2, signature)]);
  const header = Buffer.concat([bytesField(2, proof), bytesField(10000, signedHeaderData)]);
  const crx = Buffer.concat([Buffer.from("Cr24"), uint32le(3), uint32le(header.length), header, zip]);
  return { crx, id: extensionId(publicKey) };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const [zipPath, keyPath, outPath] = process.argv.slice(2);
  if (!zipPath || !keyPath || !outPath) {
    console.error("usage: node scripts/pack-crx.mjs <extension.zip> <private-key.pem> <out.crx>");
    process.exit(1);
  }
  const { crx, id } = packCrx(readFileSync(zipPath), readFileSync(keyPath));
  writeFileSync(outPath, crx);
  console.log(`packed ${outPath} (extension id ${id})`);
}
