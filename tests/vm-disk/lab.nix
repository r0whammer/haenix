{ gate }:
let
  pkgs = (builtins.getFlake (toString ../..)).inputs.nixpkgs.legacyPackages.x86_64-linux;
  inherit (pkgs) linux busybox syslinux;
  modules = pkgs.makeModulesClosure {
    kernel = linux.modules;
    firmware = pkgs.runCommand "empty-firmware" {} "mkdir -p $out/lib/firmware";
    rootModules = [ "virtio_pci" "virtio_blk" "ext4" ];
  };
  ramdisk = extra: script: pkgs.makeInitrd {
    compressor = "zstd";
    compressorArgs = [ "-3" ];
    contents = [
      { symlink = "/lib"; object = modules; suffix = "/lib"; }
      { symlink = "/bin"; object = busybox; suffix = "/bin"; }
      { symlink = "/init"; object = pkgs.writeScript "lab-init" ''
          #!/bin/sh
          set -eu
          export PATH=/bin
          mount -t proc proc /proc
          mount -t sysfs sysfs /sys
          mount -t devtmpfs devtmpfs /dev
          trap 'sync; poweroff -f' EXIT
          for module in virtio_pci virtio_blk ext4; do
            ${pkgs.kmod}/bin/modprobe "$module"
          done
          mkdir /disk
          ${script}
        '';
      }
    ] ++ extra;
  };
  installed = ramdisk [] ''
    mount -t ext4 /dev/vda /disk
    test "$(cat /disk/payload)" = haenix-lab
    if test -f /disk/first; then
      # Inject loss of the boot configuration after a successful boot.
      mv /disk/extlinux.conf /disk/saved
      rm /disk/first
      umount /disk
      echo BOOT-OK
    else
      test -f /disk/extlinux.conf
      umount /disk
      echo RECOVERED-BOOT-OK
    fi
  '';
  installer = ramdisk [
    { symlink = "/gate"; object = builtins.path { path = /. + gate; name = "lab-gate"; }; }
    { symlink = "/libc"; object = pkgs.glibc; }
  ] ''
    set -- /sys/block/vd*
    test "$#" = 1 && test "$1" = /sys/block/vda || exit 1
    test "$(cat "$1/ro")" = 0
    serial=$(cat "$1/serial")
    sectors=$(cat "$1/size")
    case "$mode" in
      review) /gate vda "$serial" "$sectors" review ;;
      install)
        test "$approval" != review
        /gate vda "$serial" "$sectors" "$approval"
        ${pkgs.e2fsprogs}/bin/mkfs.ext4 -F -O ^64bit,^metadata_csum_seed,^orphan_file /dev/vda
        mount -t ext4 /dev/vda /disk
        cp ${linux}/bzImage /disk/linux
        cp ${installed}/initrd /disk/initrd
        cp ${syslinux}/share/syslinux/ldlinux.c32 /disk/
        echo haenix-lab >/disk/payload
        touch /disk/first
        printf 'SERIAL 0 115200\nDEFAULT lab\nLABEL lab\n KERNEL linux\n APPEND initrd=initrd console=ttyS0 noapic quiet panic=1\n' >/disk/extlinux.conf
        ${syslinux}/bin/extlinux --install /disk
        umount /disk
        echo INSTALLED-OK
        ;;
      rescue)
        test "$approval" = "REPAIR-$serial"
        mount -t ext4 /dev/vda /disk
        test ! -e /disk/extlinux.conf
        mv /disk/saved /disk/extlinux.conf
        umount /disk
        echo REPAIRED-OK
        ;;
      *) exit 1 ;;
    esac
  '';
in pkgs.linkFarm "haenix-disk-lab" {
  kernel = "${linux}/bzImage";
  initrd = "${installer}/initrd";
  qemu = "${pkgs.qemu_kvm}/bin/qemu-system-x86_64";
}
