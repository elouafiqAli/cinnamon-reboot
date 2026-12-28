import { generate } from "@graphql-codegen/cli";
import { log, errorText } from "./log.ts";

export async function codegen() {
  const output = "src/generated.ts";
  log("codegen.start", { output });
  try {
    await generate({
      schema: "graphql/schema.graphql",
      documents: "graphql/operations.graphql",
      silent: true,
      generates: {
        [output]: {
          plugins: ["typescript-operations", "typed-document-node"],
          config: {
            enumsAsTypes: true,
            useTypeImports: true,
            skipTypename: true,
            scalars: { ID: "string" },
          },
        },
      },
    });
    log("codegen.ready", { output });
  } catch (error) {
    log("codegen.error", errorText(error));
    throw error;
  }
}

if (import.meta.main) await codegen();
