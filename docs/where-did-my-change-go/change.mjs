import { ccc } from "@ckb-ccc/core";

const client = new ccc.ClientPublicTestnet();
const me = await ccc.Address.fromString(process.argv[2], client);
const wallet = new ccc.SignerCkbScriptReadonly(client, me.script);

// A made-up receiver. We never send, so nobody needs to own it.
const tunde = await ccc.Script.fromKnownScript(
  client,
  ccc.KnownScript.Secp256k1Blake160,
  "0x" + "00".repeat(20),
);

const tx = ccc.Transaction.from({
  outputs: [{ lock: tunde, capacity: ccc.fixedPointFrom(100) }],
});

async function show(title) {
  const fee = await tx.getFee(client);
  console.log(`\n${title}`);
  console.log("  going in:", ccc.fixedPointToString(await tx.getInputsCapacity(client)), "CKB");
  tx.outputs.forEach((out) => {
    const who = out.lock.eq(me.script) ? "back to me" : "to Tunde";
    console.log(`  ${who}:`, ccc.fixedPointToString(out.capacity), "CKB");
  });
  console.log("  fee:", ccc.fixedPointToString(fee), "CKB");
}

await tx.completeInputsByCapacity(wallet);
await show("WITHOUT a change cell");

await tx.completeFeeBy(wallet, 1000);
await show("WITH a change cell");

process.exit(0);
