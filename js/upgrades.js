// Hệ thống 8 thẻ Nâng Cấp Vĩnh Viễn trong ván (Roguelite Pick 1 of 3 sau mỗi Boss)
const UPGRADE_POOL = [
  {
    id: "rapid_core",
    icon: "🔥",
    name: "Lõi Tăng Tốc Bắn",
    rarity: "common",
    maxStacks: 3,
    desc: "Giảm 15% thời gian hồi bắn vĩnh viễn"
  },
  {
    id: "wing_drone",
    icon: "🎯",
    name: "Vệ Tinh Hộ Vệ",
    rarity: "rare",
    maxStacks: 2,
    desc: "Thêm 1 vệ tinh bên cánh tự bắn tia laser phụ"
  },
  {
    id: "piercing",
    icon: "⚡",
    name: "Đạn Xuyên Giáp",
    rarity: "rare",
    maxStacks: 2,
    desc: "Đạn bắn xuyên thêm +1 kẻ địch phía sau"
  },
  {
    id: "power_core",
    icon: "💥",
    name: "Đạn Cường Hóa",
    rarity: "rare",
    maxStacks: 2,
    desc: "Tăng +1 sát thương cho mỗi viên đạn"
  },
  {
    id: "hull_armor",
    icon: "❤️",
    name: "Gia Cố Giáp Thân",
    rarity: "common",
    maxStacks: 99,
    desc: "Tăng +1 Máu tối đa và hồi ngay 2 máu"
  },
  {
    id: "auto_shield",
    icon: "🛡️",
    name: "Lõi Khiên Tái Tạo",
    rarity: "rare",
    maxStacks: 2,
    desc: "Tự bật khiên sau mỗi 18 giây (cấp 2: 12 giây)"
  },
  {
    id: "magnet_core",
    icon: "🧲",
    name: "Từ Trường Hút Đồ",
    rarity: "common",
    maxStacks: 2,
    desc: "Tự hút vật phẩm về tàu & +3 giây hiệu lực đồ"
  },
  {
    id: "thruster",
    icon: "🚀",
    name: "Động Cơ Né Đạn",
    rarity: "common",
    maxStacks: 2,
    desc: "Tăng +15% tốc độ bay & thu nhỏ vùng trúng đạn"
  }
];

function rollUpgradeChoices(ownedMap = {}, bossIndex = 1, count = 3) {
  const available = UPGRADE_POOL.filter((u) => (ownedMap[u.id] || 0) < u.maxStacks);
  const pool = available.length > 0 ? available.slice() : [UPGRADE_POOL.find((u) => u.id === "hull_armor")];
  const rareWeight = bossIndex >= 2 ? 0.85 : 0.55;
  const picks = [];

  while (picks.length < count && pool.length > 0) {
    let totalWeight = 0;
    for (const item of pool) {
      totalWeight += item.rarity === "rare" ? rareWeight : 1.0;
    }
    let roll = Math.random() * totalWeight;
    let chosenIdx = pool.length - 1;
    for (let i = 0; i < pool.length; i++) {
      const w = pool[i].rarity === "rare" ? rareWeight : 1.0;
      roll -= w;
      if (roll <= 0) {
        chosenIdx = i;
        break;
      }
    }
    picks.push(pool.splice(chosenIdx, 1)[0]);
  }
  return picks;
}
