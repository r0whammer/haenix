# Optional research comparison only. Do not load Clan into a project flake.
let
  inherit (import ./.) lib samples;
  src = builtins.fetchTarball {
    url = "https://codeload.github.com/clan-lol/clan-core/tar.gz/7f370d1e986525a9d9e6ebf3c02a5e26a85fe65b";
    sha256 = "sha256-ThO31mEr0aMs82W8sNQytLlSIECyBPAv2gPpV7J90Gc=";
  };
  clanLib = import (src + "/lib") { inherit lib; };
  convert = clanLib.jsonschema.fromOptions {
    typePrefix = "Probe";
    output = false;
    readOnly.input = false;
  };
  compare = name: options:
    let
      callback = convert { inherit (options) callback; };
      callbackSupported = (builtins.tryEval (builtins.deepSeq callback true)).success;
      schema = convert (removeAttrs options [ "callback" ]);
      defs = schema."$defs";
      fields = defs.ProbeInput.properties;
      listName = if name == "home" then "includes" else "ports";
      listType = if name == "home" then "ProbeIncludesInput" else "ProbePortsInput";
      itemType = if name == "home" then "string" else "integer";
    in
    assert !callbackSupported;
    assert fields.enable.type == "boolean";
    assert fields.${listName}."$ref" == "#/$defs/${listType}";
    assert defs.${listType}.type == "array";
    assert defs.${listType}.items == { type = itemType; };
    assert fields.mode.oneOf == [ { type = "null"; } { "$ref" = "#/$defs/ProbeModeInput"; } ];
    assert defs.ProbeModeInput.enum == [ "auto" "manual" ];
    assert fields.nested."$ref" == "#/$defs/ProbeNestedInput";
    assert defs.ProbeNestedInput.properties.enabled.type == "boolean";
    assert defs.ProbeNestedInput.additionalProperties.type == "string";
    assert fields.derived.type == "boolean" && !(fields.derived ? readOnly);
    { inherit callbackSupported schema; };
in {
  results = builtins.mapAttrs compare samples;
  failures = lib.runTests (import (src + "/lib/jsonschema/test.nix") { inherit lib clanLib; });
}
