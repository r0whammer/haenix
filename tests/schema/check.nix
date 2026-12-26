let
  inherit (import ./.) projection port;
  common = {
    enable.type = "boolean";
    mode.anyOf = [ { type = "null"; } { enum = [ "auto" "manual" ]; } ];
    nested = {
      type = "object";
      properties.enabled.type = "boolean";
      additionalProperties.unsupported = "freeform";
    };
    derived = { type = "boolean"; readOnly = true; };
    callback.unsupported = "functionTo";
  };
  array = type: { type = "array"; items = { inherit type; }; };
  # Complete validator for the exact unbounded integer shape under test.
  accepts = schema: value: schema == { type = "integer"; } && builtins.isInt value;
  evaluate = number: builtins.tryEval (builtins.deepSeq (port number) true);
in {
  nixos = projection.nixos == common // { ports = array "integer"; };
  home = projection.home == common // { includes = array "string"; };
  schemaAccepts = accepts projection.nixos.ports.items 65536;
  valid = (evaluate 65535).success;
  invalid = (evaluate 65536).success;
}
