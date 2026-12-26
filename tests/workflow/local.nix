{ config, ... }:
{
  time.timeZone = "Europe/London";
  assertions = [{
    assertion = config.services.caddy.enable;
    message = "This project requires a proxy.";
  }];
}
