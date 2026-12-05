import path from "node:path";
import ts from "typescript";

// tsup bundles the declarations into one file and drops `type` from
// `export type { X }`, so a class or const exported that way ends up in
// dist/index.d.ts as a value that the JS bundles do not export.
describe("opik entry point", () => {
  it("does not use `export type { ... }` for classes or consts", () => {
    const root = path.resolve(__dirname, "../..");
    const indexFile = path.join(root, "src/opik/index.ts");
    const configFile = ts.readConfigFile(
      path.join(root, "tsconfig.json"),
      ts.sys.readFile,
    );
    const { options } = ts.parseJsonConfigFileContent(
      configFile.config,
      ts.sys,
      root,
    );
    const program = ts.createProgram([indexFile], {
      ...options,
      incremental: false,
      noEmit: true,
    });
    const checker = program.getTypeChecker();
    const source = program.getSourceFile(indexFile)!;

    const valuesExportedAsTypes: string[] = [];
    for (const statement of source.statements) {
      if (
        !ts.isExportDeclaration(statement) ||
        !statement.exportClause ||
        !ts.isNamedExports(statement.exportClause)
      ) {
        continue;
      }
      for (const specifier of statement.exportClause.elements) {
        if (!statement.isTypeOnly && !specifier.isTypeOnly) continue;
        const local = checker.getExportSpecifierLocalTargetSymbol(specifier);
        const target =
          local && local.flags & ts.SymbolFlags.Alias
            ? checker.getAliasedSymbol(local)
            : local;
        if (target && target.flags & ts.SymbolFlags.Value) {
          valuesExportedAsTypes.push(specifier.name.text);
        }
      }
    }

    expect(valuesExportedAsTypes).toEqual([]);
  }, 60_000);
});
