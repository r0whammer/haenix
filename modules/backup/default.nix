# Lab policy for the local PostgreSQL 17 fleet layout.
let
  nightly = service: keep: {
    inherit service keep;
    hourUTC = 2;
    state = "/var/lib/${service}";
    database = service;
    consistency = "stop-writers-pg-dump-and-state";
  };
in {
  forgejo = nightly "forgejo" 2;
  vaultwarden = nightly "vaultwarden" 3;
}
