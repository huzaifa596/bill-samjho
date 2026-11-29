import {
  BedrockRuntimeClient,
  ConverseCommand,
  type ContentBlock,
  type ImageFormat,
} from "@aws-sdk/client-bedrock-runtime";

const client = new BedrockRuntimeClient({});

/** Set by the stack: Amazon Nova 2 Lite (global profile) by default, Claude Haiku 4.5 (AU profile) with -c model=claude. */
export const MODEL_ID = process.env.BEDROCK_MODEL_ID ?? "global.amazon.nova-2-lite-v1:0";

/**
 * Calls Bedrock with one forced tool, so the answer is always a JSON object matching `schema`.
 * Returns the tool input (still untrusted: callers must normalize it).
 */
export async function callTool(opts: {
  system: string;
  content: ContentBlock[];
  toolName: string;
  schema: Record<string, unknown>;
  maxTokens?: number;
}): Promise<unknown> {
  const res = await client.send(
    new ConverseCommand({
      modelId: MODEL_ID,
      system: [{ text: opts.system }],
      messages: [{ role: "user", content: opts.content }],
      inferenceConfig: { maxTokens: opts.maxTokens ?? 2000, temperature: 0 },
      toolConfig: {
        tools: [{ toolSpec: { name: opts.toolName, inputSchema: { json: opts.schema as never } } }],
        toolChoice: { tool: { name: opts.toolName } },
      },
    }),
  );
  const block = res.output?.message?.content?.find((b) => b.toolUse?.name === opts.toolName);
  if (!block?.toolUse) throw new Error(`Bedrock did not call ${opts.toolName} (stop reason: ${res.stopReason}).`);
  return block.toolUse.input;
}

export function imageBlock(bytes: Uint8Array, contentType: string): ContentBlock {
  const formats: Record<string, ImageFormat> = {
    "image/jpeg": "jpeg",
    "image/png": "png",
    "image/webp": "webp",
  };
  const format = formats[contentType];
  if (!format) throw new Error(`Unsupported image type ${contentType}.`);
  return { image: { format, source: { bytes } } };
}
