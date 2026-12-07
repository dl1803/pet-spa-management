import { existsSync, readFileSync } from "node:fs";
import { extname } from "node:path";
import ts from "typescript";

const root = new URL("../", import.meta.url);

export async function resolve(specifier, context, nextResolve) {
  if (specifier === "next/link" || specifier === "next/navigation") {
    return nextResolve(`${specifier}.js`, context);
  }
  const url = specifier.startsWith("@/") ? new URL(specifier.slice(2), root)
    : specifier.startsWith(".") && context.parentURL ? new URL(specifier, context.parentURL) : null;
  if (url?.href.startsWith(root.href) && !extname(url.pathname)) {
    for (const extension of [".ts", ".tsx"]) {
      const file = new URL(`${url.href}${extension}`);
      if (existsSync(file)) return nextResolve(file.href, context);
    }
  }
  return nextResolve(specifier, context);
}

export async function load(url, context, nextLoad) {
  if (!url.startsWith(root.href) || !/\.tsx?$/.test(url)) return nextLoad(url, context);
  const { outputText } = ts.transpileModule(readFileSync(new URL(url), "utf8"), {
    fileName: url,
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
  });
  return { format: "module", source: outputText, shortCircuit: true };
}
