import { z } from "zod";

// What the browser answers (WebAuthn's JSON form); @simplewebauthn/server checks what is in it.
const b64 = z.string().regex(/^[\w-]+$/).max(20_000);
const credential = { id: b64, rawId: b64, type: z.literal("public-key"), clientExtensionResults: z.object({}).default({}) };
const state = z.string().min(1).max(2000);

export const passkeySavedSchema = z.object({
  state,
  response: z.object({
    ...credential,
    response: z.object({
      clientDataJSON: b64,
      attestationObject: b64,
      transports: z.array(z.enum(["ble", "cable", "hybrid", "internal", "nfc", "smart-card", "usb"])).max(10).optional().catch(undefined),
    }),
  }),
});

export const passkeyAnswerSchema = z.object({
  state,
  response: z.object({
    ...credential,
    response: z.object({ clientDataJSON: b64, authenticatorData: b64, signature: b64, userHandle: b64.optional() }),
  }),
});
