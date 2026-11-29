/**
 * Does the microphone look like Bluetooth earphones? Only a hint for showing a
 * tip: device labels are free text and appear only after mic permission.
 *
 * Why it matters: Chrome's speech recognition always uses the system default
 * input (a page cannot choose it). When that input is the earbuds, opening the
 * mic switches them from stereo playback (A2DP) to the low-quality headset
 * profile (HFP) and back when it closes, which garbles spoken replies.
 */
const BT_LABEL =
  /bluetooth|airpods|beats|\bbuds\b|buds\d|hands-?free|\bwh-\d|\bwf-\d|jabra|bose|\bjbl\b|\bboat\b|rockerz|airdopes|plantronics|soundcore|skullcandy|\bbt\b/i;

export function looksBluetooth(label: string): boolean {
  return BT_LABEL.test(label);
}

interface DeviceLike {
  kind: string;
  deviceId: string;
  label: string;
}

/**
 * The label of the default microphone when it looks like Bluetooth, else null.
 * Chrome lists the system default as deviceId "default"; other browsers list it first.
 */
export function bluetoothInput(devices: readonly DeviceLike[]): string | null {
  const inputs = devices.filter((d) => d.kind === "audioinput" && d.label);
  if (!inputs.length) return null; // no permission yet: labels are empty
  const def = inputs.find((d) => d.deviceId === "default") ?? inputs[0];
  return looksBluetooth(def.label) ? def.label.replace(/^Default\s*-\s*/i, "") : null;
}

/** Ask the browser for its devices; never throws, never asks for permission itself. */
export async function detectBluetoothInput(): Promise<string | null> {
  try {
    const list = await navigator.mediaDevices?.enumerateDevices?.();
    return list ? bluetoothInput(list) : null;
  } catch {
    return null;
  }
}
