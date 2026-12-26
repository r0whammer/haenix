{ config, lib, ... }:
{
  fileSystems = lib.mkOverride 5 (config.virtualisation.fileSystems // {
    "/" = {
      device = "/dev/disk/by-uuid/8e201a23-47d6-4a7b-a0b0-761c9bf4c496";
      fsType = "ext4";
    };
  });
}
