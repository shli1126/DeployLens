import { ids } from "../../contracts/src/index.js";

function fixtureOrigin(port: string): string {
  if (!/^\d{1,5}$/.test(port) || Number(port) < 1 || Number(port) > 65535) {
    throw new Error("Invalid fixture port");
  }
  return `http://127.0.0.1:${port}`;
}

export const targets: ReadonlyMap<string, string> = new Map([
  [ids.a, fixtureOrigin(process.env.FIXTURE_A_PORT ?? "4101")],
  [ids.b, fixtureOrigin(process.env.FIXTURE_B_PORT ?? "4102")],
]);
