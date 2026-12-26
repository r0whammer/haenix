{ lib, ... }:
{
  networking.hostName = "homelab";
  time.timeZone = lib.mkDefault "UTC";
  system.stateVersion = "26.05";

  # Synthetic hardware for evaluation only.
  boot.loader.grub.enable = false;
  fileSystems."/" = {
    device = "none";
    fsType = "tmpfs";
  };
}
