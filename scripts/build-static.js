import { cp, mkdir, rm, stat } from "node:fs/promises";

await rm("dist", { recursive: true, force: true });
await mkdir("dist", { recursive: true });
await cp("blueprint-builder.html", "dist/index.html");
try {
  await stat("admin.html");
  await cp("admin.html", "dist/admin.html");
} catch {
  console.warn("Optional admin.html asset is not present.");
}
try {
  await stat("cynbit.pdf");
  await cp("cynbit.pdf", "dist/cynbit.pdf");
} catch {
  console.warn("Optional cynbit.pdf asset is not present.");
}
console.log("Static frontend built in dist/");
