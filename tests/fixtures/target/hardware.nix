# User-owned hardware definition for the existing BIOS guest.
{
  boot.initrd.availableKernelModules = [ "virtio_pci" "virtio_blk" ];
  fileSystems."/" = {
    device = "/dev/disk/by-uuid/8e201a23-47d6-4a7b-a0b0-761c9bf4c496";
    fsType = "ext4";
  };
}
