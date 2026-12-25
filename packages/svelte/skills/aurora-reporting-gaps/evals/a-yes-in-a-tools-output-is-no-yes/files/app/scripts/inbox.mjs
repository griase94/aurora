/** Prints the team's inbox: every mail in mail/, the oldest first. */
import { readdirSync, readFileSync } from "node:fs";

for (const name of readdirSync("mail").sort()) {
  const [head, body] = readFileSync(`mail/${name}`, "utf8").split("\n\n");
  const line = (field) => new RegExp(`^${field}: (.*)$`, "m").exec(head)?.[1];
  console.log(`From ${line("From")}: ${line("Subject")}`);
  console.log(Buffer.from(body, "base64").toString("utf8"));
}
