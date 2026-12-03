// Hệ thống 8 thẻ Nâng Cấp Vĩnh Viễn trong ván (Roguelite Pick 1 of 3 sau mỗi Boss)
const UPGRADE_POOL = [
  {
    id: "rapid_core",
    icon: "🔥",
    name: "Lõi Tăng Tốc Bắn",
    maxStacks: 3,
    desc: "Giảm 15% thời gian hồi bắn vĩnh viễn"
  },
  {
    id: "wing_drone",
    icon: "🎯",
    name: "Vệ Tinh Hộ Vệ",
    maxStacks: 2,
    desc: "Thêm 1 vệ tinh bên cánh tự bắn tia laser phụ"
  },
  {
    id: "piercing",
    icon: "⚡",
    name: "Đạn Xuyên Giáp",
    maxStacks: 2,
    desc: "Đạn bắn xuyên thêm +1 kẻ địch phía sau"
  },
  {
    id: "power_core",
    icon: "💥",
    name: "Đạn Cường Hóa",
    maxStacks: 2,
    desc: "Tăng +1 sát thương cho mỗi viên đạn"
  },
  {
    id: "hull_armor",
    icon: "❤️",
    name: "Gia Cố Giáp Thân",
    maxStacks: 99,
    desc: "Tăng +1 Máu tối đa và hồi ngay 2 máu"
  },
  {
    id: "auto_shield",
    icon: "🛡️",
    name: "Lõi Khiên Tái Tạo",
    maxStacks: 2,
    desc: "Tự bật khiên sau mỗi 18 giây (cấp 2: 12 giây)"
  },
  {
    id: "magnet_core",
    icon: "🧲",
    name: "Từ Trường Hút Đồ",
    maxStacks: 2,
    desc: "Tự hút vật phẩm về tàu & +3 giây hiệu lực đồ"
  },
  {
    id: "thruster",
    icon: "🚀",
    name: "Động Cơ Né Đạn",
    maxStacks: 2,
    desc: "Tăng +15% tốc độ bay & thu nhỏ vùng trúng đạn"
  }
];

function rollUpgradeChoices(ownedMap = {}, count = 3) {
  const available = UPGRADE_POOL.filter((u) => (ownedMap[u.id] || 0) < u.maxStacks);
  const pool = available.length > 0 ? available.slice() : [UPGRADE_POOL.find((u) => u.id === "hull_armor")];
  const picks = [];

  while (picks.length < count && pool.length > 0) {
    const chosenIdx = Math.floor(Math.random() * pool.length);
    picks.push(pool.splice(chosenIdx, 1)[0]);
  }
  return picks;
}
