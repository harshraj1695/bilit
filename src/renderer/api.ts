import type { Api, Input, Operation, Outputs } from "../shared/contracts";
declare global {
  interface Window {
    pos: Api;
  }
}
let epoch = 0;
export async function call<K extends Operation>(
  operation: K,
  input: Input<K>,
): Promise<Outputs[K]> {
  if (operation === "login" || operation === "logout") epoch++;
  const originatingEpoch = epoch;
  const response = await window.pos[operation](input as never);
  if (originatingEpoch !== epoch)
    throw new Error("Account changed; result discarded");
  if (!response.ok) {
    if (response.error.code === "AUTH" || response.error.code === "STALE") {
      epoch++;
      window.dispatchEvent(new Event("session-expired"));
    }
    throw new Error(response.error.message);
  }
  return response.data as Outputs[K];
}
