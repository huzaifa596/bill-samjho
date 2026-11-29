import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient, GetCommand, UpdateCommand } from "@aws-sdk/lib-dynamodb";

export const TABLE = process.env.TABLE_NAME ?? "";
export const doc = DynamoDBDocumentClient.from(new DynamoDBClient({}), {
  marshallOptions: { removeUndefinedValues: true, convertClassInstanceToMap: true },
});

export type BillStatus =
  | "awaiting-upload"
  | "extracting"
  | "needs-confirmation"
  | "auditing"
  | "done"
  | "failed";

/** Items expire 7 days after creation (DynamoDB TTL). */
export const ttlFromNow = (days = 7) => Math.floor(Date.now() / 1000) + days * 86400;

export async function getBill(billId: string) {
  const res = await doc.send(new GetCommand({ TableName: TABLE, Key: { billId } }));
  return res.Item;
}

/** Sets the given attributes (plus updatedAt) on a bill item. */
export async function updateBill(billId: string, attrs: Record<string, unknown>) {
  const all = { ...attrs, updatedAt: new Date().toISOString() };
  const names: Record<string, string> = {};
  const values: Record<string, unknown> = {};
  const sets = Object.entries(all).map(([k, v], i) => {
    names[`#k${i}`] = k;
    values[`:v${i}`] = v;
    return `#k${i} = :v${i}`;
  });
  await doc.send(
    new UpdateCommand({
      TableName: TABLE,
      Key: { billId },
      UpdateExpression: `SET ${sets.join(", ")}`,
      ExpressionAttributeNames: names,
      ExpressionAttributeValues: values,
    }),
  );
}

/** JSON can't hold Infinity (the open top slab); store it as null. */
export const jsonSafe = <T>(value: T): T => JSON.parse(JSON.stringify(value, (_k, v) => (v === Infinity ? null : v)));
