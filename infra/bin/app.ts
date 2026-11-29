import { App, Tags } from "aws-cdk-lib";
import { BillSamjhoStack } from "../lib/stack.js";

const app = new App();

// New AWS experience: every resource must live in the project's assigned Region.
const stack = new BillSamjhoStack(app, "BillSamjho", {
  env: { account: process.env.CDK_DEFAULT_ACCOUNT, region: "ap-southeast-2" },
  description: "Bill Samjho: explains and audits LESCO electricity bills (hackathon build)",
});
Tags.of(stack).add("project", "bill-samjho");
