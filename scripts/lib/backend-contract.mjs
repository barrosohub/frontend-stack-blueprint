// Rules for the `rust` and `go` sections of stack.yaml and for the profiles that use them.

function preReleaseFailures(section, specs) {
  return Object.entries(specs).flatMap(([name, { min, current, pre_1_0 }]) => {
    const label = `stack.yaml: ${section}.${name}`;
    if (!current.startsWith("0.")) {
      return pre_1_0 ? [`${label} is ${current}, so pre_1_0 must go`] : [];
    }
    const minor = Number(current.split(".")[1]);
    const failures = [];
    if (!pre_1_0) {
      failures.push(`${label} is below 1.0 and needs a reason in pre_1_0`);
    }
    if (
      !min.startsWith(`>=0.${minor}.`) ||
      !min.endsWith(` <0.${minor + 1}.0`)
    ) {
      failures.push(`${label} must stay inside the 0.${minor} minor`);
    }
    return failures;
  });
}

function settingFailures(profileDocuments, expectedByKey) {
  return [...profileDocuments].flatMap(([path, { requirements }]) =>
    (requirements.settings ?? []).flatMap((setting) => {
      const expected = expectedByKey[`${setting.file}: ${setting.key}`];
      const declared = setting.min_version ?? setting.any_of.join(" or ");
      return expected && declared !== expected
        ? [
            `${path}: ${setting.id} expects ${declared}, but stack.yaml says ${expected}`,
          ]
        : [];
    }),
  );
}

export function goContractFailures({ go }, profileDocuments) {
  return [
    ...preReleaseFailures("go.modules", go.modules),
    ...preReleaseFailures("go.tools", go.tools),
    ...settingFailures(profileDocuments, { "go.mod: go": go.toolchain.min }),
  ];
}

export function rustContractFailures(stack, profileDocuments) {
  const { toolchain, crates, tools } = stack.rust;
  const failures = [
    ...preReleaseFailures("rust.crates", crates),
    ...preReleaseFailures("rust.tools", tools),
  ];

  for (const [path, { requirements }] of profileDocuments) {
    for (const { id, ecosystem, any_of } of requirements.packages) {
      if (ecosystem !== "cargo") continue;
      for (const name of any_of) {
        if (!crates[name]) {
          failures.push(`${path}: ${id} names ${name}, which stack.yaml lacks`);
        }
      }
    }
  }
  return [
    ...failures,
    ...settingFailures(profileDocuments, {
      "rust-toolchain.toml: toolchain.channel": toolchain.min,
      "Cargo.toml: package.edition": toolchain.edition,
    }),
  ];
}
