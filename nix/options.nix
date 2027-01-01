# Describe every NixOS and Home Manager option as one line of JSON.
#
#   p  path. <name> stands for a name that the user picks and * for a list item
#   t  type: k = kind, c = inner types, o = choices as Nix, min and max = limits,
#      full = not empty, n = name of a kind that has no form of its own
#   y  the same type in words
#   d  description    v  default as Nix    e  example as Nix    f  source file
#   h  belongs to Home Manager    r  read only    i  internal or hidden
#   s  accepts a whole NixOS ("nixos") or Home Manager ("home") configuration
{
  pkgs,
  nixpkgs,
  home-manager,
}:
let
  inherit (pkgs) lib;
  inherit (lib)
    any
    concatMap
    hasInfix
    hasPrefix
    isOption
    optionalAttrs
    ;

  textOf = value: if lib.isString value then value else value.text or "";
  plain = text: builtins.unsafeDiscardStringContext (lib.removeSuffix "\n" (textOf text));

  # Formats such as JSON and YAML contain themselves. One kind covers them all.
  # Their inner descriptions can be endless too, so only the structure is read.
  loops =
    budget: type:
    budget == 0
    || any (loops (if type.name == "either" then budget else budget - 1)) (
      lib.filter (t: (t._type or "") == "option-type") (lib.attrValues (type.nestedTypes or { }))
    );

  branches =
    type:
    if type.name == "either" then
      branches type.nestedTypes.left ++ branches type.nestedTypes.right
    else
      [ type ];

  isGroup = name: lib.elem name [ "attrsOf" "lazyAttrsOf" "loaOf" ];

  shape =
    type:
    let
      name = type.name or "unspecified";
      is = lib.elem name;
      nested = type.nestedTypes or { };
      payload = type.functor.payload or null;
      range = builtins.match ".*between (-?[0-9]+) and (-?[0-9]+)[^0-9]*" (type.description or "");
      kind = k: { inherit k; };
      wrap = k: types: {
        inherit k;
        c = map shape types;
      };
      number =
        k:
        kind k
        // optionalAttrs (range != null) {
          min = lib.toInt (lib.head range);
          max = lib.toInt (lib.last range);
        }
        // optionalAttrs (is [ "unsignedInt" "numberNonnegative" "nonnegativeFloat" ]) { min = 0; }
        // optionalAttrs (is [ "positiveInt" "numberPositive" ]) { min = 1; };
    in
    if loops 6 type then
      kind "data"
    else if is [ "bool" "boolByOr" ] then
      kind "bool"
    else if hasPrefix "int" name || hasInfix "signedInt" name || name == "positiveInt" then
      number "int"
    else if name == "float" || hasPrefix "number" name || name == "nonnegativeFloat" then
      number "float"
    else if name == "separatedString" && (payload.sep or "") == "\n" then
      kind "lines"
    else if
      is [ "str" "singleLineStr" "separatedString" "goDuration" "kernelParam" "ipAddress" ]
      || hasPrefix "strMatching" name
      || hasPrefix "passwdEntry" name
    then
      kind "str"
    else if name == "nonEmptyStr" then
      kind "str" // { full = true; }
    else if name == "path" || name == "fileset" then
      kind "path"
    else if name == "package" || name == "shellPackage" then
      kind "package"
    else if name == "enum" then
      kind "enum"
      // {
        o = map (value: plain (lib.generators.toPretty { multiline = false; } value)) (payload.values or payload);
      }
    else if name == "nullOr" then
      wrap "null" [ nested.elemType ]
    else if name == "unique" then
      shape nested.elemType
    else if name == "listOf" then
      wrap "list" [ nested.elemType ] // optionalAttrs (!(type.check [ ])) { full = true; }
    else if name == "attrListOf" then
      wrap "pairs" [ nested.elemType ]
    else if isGroup name then
      wrap "attrs" [ nested.elemType ]
    else if name == "attrs" then
      wrap "attrs" [ lib.types.anything ]
    else if name == "submodule" then
      kind "sub" // optionalAttrs (nested ? freeformType) { c = [ (shape nested.freeformType) ]; }
    else if name == "attrTag" then
      kind "tag" // { o = lib.attrNames nested; }
    else if name == "either" then
      wrap "either" (branches type)
    else if name == "coercedTo" then
      wrap "either" [ nested.finalType nested.coercedType ]
    else if name == "functionTo" then
      wrap "func" [ nested.elemType ]
    else if name == "deferredModule" then
      kind "module"
    else
      kind "any" // { n = name; };

  # Options inside a type, with the path that a definition would use. The manual
  # skips alternatives such as "text or a submodule", so nobody evaluates their
  # examples upstream and some are broken. Those options are not "documented".
  within =
    documented: prefix: type:
    let
      name = type.name or "";
      nested = type.nestedTypes or { };
      options = (type.getSubOptions or (_: { })) prefix;
    in
    # A value that contains itself has no fixed options inside.
    if lib.length prefix > 16 || loops 6 type then
      [ ]
    else if name == "either" then
      within false prefix nested.left ++ within false prefix nested.right
    else if name == "coercedTo" then
      within documented prefix nested.finalType ++ within false prefix nested.coercedType
    else if name == "nullOr" || name == "unique" then
      within documented prefix nested.elemType
    else if isGroup name then
      within documented (prefix ++ [ "<${type.functor.payload.placeholder or "name"}>" ]) nested.elemType
    else if name == "listOf" || name == "attrListOf" then
      within documented (prefix ++ [ "*" ]) nested.elemType
    else if options == { } then
      [ ]
    else
      collect documented prefix (removeAttrs options [ "_module" ]);

  collect =
    documented: prefix: options:
    concatMap (
      name:
      let
        value = options.${name};
        # Nixpkgs keeps the options of a freeform type under this name.
        path = if name == "_freeformOptions" then prefix else prefix ++ [ name ];
      in
      if isOption value then
        describe documented path value
      else if lib.isAttrs value then
        collect documented path value
      else
        [ ]
    ) (lib.attrNames options);

  systems = {
    "containers.<name>.config" = "nixos";
    "specialisation.<name>.configuration" = "nixos";
    "virtualisation.vmVariant" = "nixos";
    "virtualisation.vmVariantWithBootLoader" = "nixos";
    "virtualisation.vmVariantWithDisko" = "nixos";
    "home-manager.users" = "home";
  };
  whole = {
    nixos.k = "sub";
    home = {
      k = "attrs";
      c = [ { k = "sub"; } ];
    };
  };

  describe =
    documented: path: option:
    let
      type = option.type or lib.types.unspecified;
      visible = option.visible or true;
      hidden = visible == false || visible == "transparent" || (option.internal or false);
      deep = if lib.isBool visible then visible else visible == "transparent";
      system = systems.${lib.concatStringsSep "." path} or null;
      files = lib.filter lib.isString (map toString (option.declarations or [ ]));
      relative = file: lib.removePrefix "${home-manager}/" (lib.removePrefix "${nixpkgs}/" file);
      render = value: plain (lib.options.renderOptionValue value);
    in
    [
      (
        {
          p = path;
          t = if system == null then shape type else whole.${system};
          y = plain (type.description or "unspecified value");
        }
        // optionalAttrs (textOf (option.description or "") != "") { d = plain option.description; }
        # Hidden defaults may depend on values that only a real machine has.
        // optionalAttrs (option ? defaultText || (option ? default && !hidden)) {
          v = render (option.defaultText or option.default);
        }
        // optionalAttrs (option ? example && documented && !hidden) { e = render option.example; }
        // optionalAttrs (files != [ ]) { f = plain (relative (lib.head files)); }
        // optionalAttrs (option.readOnly or false) { r = true; }
        // optionalAttrs hidden { i = true; }
        // optionalAttrs (system != null) { s = system; }
      )
    ]
    ++ lib.optionals (deep && system == null) (within documented path type);

  line = entry: builtins.unsafeDiscardStringContext (builtins.toJSON entry) + "\n";

  homeLib = import "${home-manager}/modules/lib/stdlib-extended.nix" lib;

  # Reading a name must not fail for packages that need a license or another system.
  every = import nixpkgs {
    inherit (pkgs.stdenv.hostPlatform) system;
    overlays = [ ];
    config = {
      allowAliases = false;
      allowBroken = true;
      allowUnfree = true;
      allowUnsupportedSystem = true;
      allowInsecurePredicate = _: true;
    };
  };
  folders = lib.filterAttrs (_: type: type == "directory") (builtins.readDir "${nixpkgs}/pkgs/by-name");
  byName = lib.concatMapAttrs (folder: _: builtins.readDir "${nixpkgs}/pkgs/by-name/${folder}") folders;
  summary =
    name:
    let
      value = every.${name};
      text = lib.replaceStrings [ "\n" ] [ " " ] (value.meta.description or "");
      found = builtins.tryEval (if lib.isDerivation value then builtins.seq text text else null);
    in
    lib.optionalString (found.success && found.value != null) "pkgs.${lib.strings.escapeNixIdentifier name}\t${plain found.value}\n";
  # Removed names stay in lib as errors.
  functions = set: lib.filter (name: (builtins.tryEval (lib.isFunction set.${name})).value) (lib.attrNames set);
  packageSetNames = lib.concatMapStrings (
    set: lib.concatMapStrings (name: "pkgs.${set}.${lib.strings.escapeNixIdentifier name}\n") (lib.attrNames every.${set})
  );
in
{
  nixos = lib.concatMapStrings line (
    collect true [ ] (import "${nixpkgs}/nixos/lib/eval-config.nix" {
      system = null;
      modules = [
        {
          nixpkgs.hostPlatform = pkgs.stdenv.hostPlatform.system;
          system.stateVersion = lib.trivial.release;
        }
        "${home-manager}/nixos"
      ];
    }).options
  );

  home = lib.concatMapStrings (entry: line (entry // { h = true; })) (
    collect true [ ] (homeLib.evalModules {
      class = "homeManager";
      modules =
        import "${home-manager}/modules/modules.nix" {
          inherit pkgs;
          lib = homeLib;
          check = false;
        }
        ++ [
          {
            _module.args.pkgs = lib.mkForce pkgs;
            # Defaults that depend on the release use the current one.
            home = {
              stateVersion = lib.trivial.release;
              username = "name";
              homeDirectory = "/home/name";
            };
          }
        ];
    }).options
  );

  # Everything that a value can refer to, one per line with a description if known.
  packages =
    lib.concatMapStrings (name: "pkgs.${lib.strings.escapeNixIdentifier name}\n") (lib.attrNames byName)
    + lib.concatMapStrings summary (lib.filter (name: !(byName ? ${name})) (lib.attrNames every));
  names =
    lib.concatMapStrings (name: "lib.${lib.strings.escapeNixIdentifier name}\n") (functions lib)
    + lib.concatMapStrings (name: "builtins.${lib.strings.escapeNixIdentifier name}\n") (functions builtins)
    + packageSetNames [
      "gnomeExtensions"
      "kdePackages"
      "python3Packages"
      "vimPlugins"
    ];

  # The standalone package picker can page through larger families without
  # adding them to general expression completion. Read only attribute names.
  packageFamilies = packageSetNames [
    "emacsPackages"
    "fishPlugins"
    "gimpPlugins"
    "haskellPackages"
    "hyprlandPlugins"
    "kakounePlugins"
    "nerd-fonts"
    "ocamlPackages"
    "perlPackages"
    "postgresqlPackages"
    "rPackages"
    "rubyPackages"
    "tmuxPlugins"
  ];

  source = "${nixpkgs}";

  # Keep the upstream MIT texts and file-specific credits with the extracted
  # documentation. The listed packages retain their individual licenses.
  notices = ''
    Nixpkgs and NixOS (${nixpkgs.rev})
    https://github.com/NixOS/nixpkgs

    COSMIC modules and package definitions
    SPDX-FileCopyrightText: Lily Foster <lily@lily.flowers>
    luarenamer package definition
    SPDX-FileCopyrightText: 2025-2026 Hana Kretzer <hanakretzer@nanoyaki.space>
    lib/gvariant.nix
    Copyright (c) 2017-2022 Home Manager contributors

    ${builtins.readFile "${nixpkgs}/COPYING"}
    Home Manager (${home-manager.rev})
    https://github.com/nix-community/home-manager

    modules/launchd/launchd.nix (from nix-darwin)
    Copyright 2017 Daiderd Jordan

    ${builtins.readFile "${home-manager}/LICENSE"}
  '';
}
