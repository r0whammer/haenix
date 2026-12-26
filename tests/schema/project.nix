# A bounded description of selected declarations. Never inspect option values.
{ lib }:
let
  project = depth: type:
    let
      child = project (depth - 1);
      unknown = { unsupported = type.name; };
    in
    if depth == 0 then { unsupported = "depth"; }
    else if type.name == "bool" then { type = "boolean"; }
    else if type.name == "str" then { type = "string"; }
    else if type.name == "unsignedInt16" then { type = "integer"; }
    else if type.name == "enum" then
      let values = type.functor.payload.values;
      in if values != [ ] && builtins.all builtins.isString values
         then { enum = values; } else unknown
    else if type.name == "listOf" then {
      type = "array";
      items = child type.nestedTypes.elemType;
    }
    else if type.name == "nullOr" then {
      anyOf = [ { type = "null"; } (child type.nestedTypes.elemType) ];
    }
    else if type.name == "submodule" then
      let
        options = type.getSubOptions [];
        freeform = options._module.freeformType.definitions or [];
      in {
        type = "object";
        properties = fields (depth - 1) (removeAttrs options [ "_module" "_freeformOptions" ]);
        additionalProperties = if builtins.any (v: v != null) freeform
          then { unsupported = "freeform"; } else false;
      }
    else unknown;

  fields = depth: lib.mapAttrs (_: option:
    if !lib.isOption option then { unsupported = "namespace"; }
    else project depth option.type // lib.optionalAttrs (option.readOnly or false) {
      readOnly = true;
    });
in fields 6
