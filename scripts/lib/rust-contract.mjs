// Rules for the `rust` section of stack.yaml and for the profiles that use it.

function preReleaseFailures(section, specs) {
  return Object.entries(specs).flatMap(([name, { min, current, pre_1_0 }]) => {
    const label = `stack.yaml: rust.${section}.${name}`;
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

export function rustContractFailures(stack, profileDocuments) {
  const { toolchain, crates, tools } = stack.rust;
  const failures = [
    ...preReleaseFailures("crates", crates),
    ...preReleaseFailures("tools", tools),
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
    for (const setting of requirements.settings ?? []) {
      const expected = {
        "toolchain.channel": toolchain.min,
        "package.edition": toolchain.edition,
      }[setting.key];
      const declared = setting.min_version ?? setting.any_of.join(" or ");
      if (expected && declared !== expected) {
        failures.push(
          `${path}: ${setting.id} expects ${declared}, but stack.yaml says ${expected}`,
        );
      }
    }
  }
  return failures;
}
