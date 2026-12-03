// Cấu hình chung toàn bộ thông số game (dễ chỉnh sửa và giải thích khi bảo vệ)
const GAME_CONFIG = {
  CANVAS_WIDTH: 480,
  CANVAS_HEIGHT: 680,

  // Thông số phi thuyền người chơi
  PLAYER: {
    WIDTH: 44,
    HEIGHT: 48,
    SPEED: 5.2,
    MAX_HP: 3,
    SHOOT_COOLDOWN_MS: 180,     // Khoảng cách giữa 2 phát bắn (mili-giây)
    INVINCIBLE_MS: 1200         // Thời gian miễn nhiễm sát thương sau khi trúng đạn
  },

  // Thông số đạn người chơi
  BULLET: {
    WIDTH: 5,
    HEIGHT: 16,
    SPEED: 9
  },

  // Thông số quái vật thường
  ENEMY: {
    BASE_SPAWN_MS: 1100,        // Tốc độ sinh quái ban đầu
    MIN_SPAWN_MS: 380,          // Nhanh nhất khi lên wave cao
    SCORE_PER_KILL: 10
  },

  // Chế độ chơi Vô tận (đua điểm và độ khó tăng dần theo số Boss đã hạ)
  ENDLESS: {
    LABEL: "Vô tận",
    PLAYER_BASE_HP: 3,
    POINTS_PER_WAVE: 180,
    SPAWN_DECAY_PER_WAVE_MS: 65,
    SPAWN_DECAY_PER_TIER_MS: 55,
    MIN_SPAWN_MS: 310,
    SPEED_PER_WAVE: 0.14,
    SPEED_PER_TIER: 0.45,
    MAX_SPEED_BONUS: 3.4
  },

  // Thông số Boss xuất hiện định kỳ theo mốc điểm hiệp phụ
  BOSS: {
    FIRST_BOSS_SCORE: 600,      // Điểm cần đạt để gặp Boss đầu tiên
    POINTS_BETWEEN_BOSSES: 650, // Điểm hiệp phụ tối thiểu giữa các Boss
    EXTRA_POINTS_PER_TIER: 150, // Mỗi vòng Boss tăng thêm điểm hiệp phụ
    WIDTH: 112,
    HEIGHT: 76,
    BASE_HP: 36,
    HP_PER_APPEARANCE: 26,
    SPEED_X: 2.2,
    SHOOT_INTERVAL_MS: 1150,
    MIN_SHOOT_INTERVAL_MS: 520,
    BULLET_SPEED: 4.4,
    SCORE_REWARD: 150,
    SCORE_BONUS_PER_BOSS: 50
  },

  // Đội hình quái định kỳ kiểu bắn ruồi (Format Wave)
  FORMAT_WAVE: {
    FIRST_DELAY_MS: 18000,
    INTERVAL_MS: 34000
  },

  // Kỹ năng chủ động từ thẻ Roguelite
  SKILLS: {
    LIGHTNING: { BASE_COOLDOWN_MS: 2800, COOLDOWN_STEP_MS: 450, RANGE: 360, CHAIN_RANGE: 210 },
    FIRE_BOMB: { BASE_COOLDOWN_MS: 3200, COOLDOWN_STEP_MS: 450, SPEED: 7.2, BASE_RADIUS: 72, RADIUS_STEP: 18 },
    SNIPER: { BASE_COOLDOWN_MS: 2600, COOLDOWN_STEP_MS: 400 }
  },

  // Thông số vật phẩm rơi (Power-up)
  POWERUP: {
    SIZE: 28,
    SPEED_Y: 2.1,
    DROP_CHANCE: 0.22,          // 22% rơi vật phẩm khi diệt quái
    WEAPON_DURATION_MS: 10000,  // Đạn nâng cấp giữ trong 10 giây
    SHIELD_DURATION_MS: 8000    // Khiên bảo vệ giữ trong 8 giây
  },

  // Khóa lưu trữ trên trình duyệt (localStorage)
  HIGH_SCORE_KEY: "space_shooter_cntt_highscore",
  LEADERBOARD_KEY: "space_shooter_cntt_leaderboard_v2",
  LEADERBOARD_LIMIT: 5,
  LAST_PLAYER_NAME_KEY: "space_shooter_cntt_last_name",
  SOUND_MUTED_KEY: "space_shooter_cntt_muted",
  SOUND_VOLUME_KEY: "space_shooter_cntt_volume",
  MUSIC_VOLUME_KEY: "space_shooter_cntt_music_volume",
  SFX_VOLUME_KEY: "space_shooter_cntt_sfx_volume",
  DEV_MODE_KEY: "space_shooter_cntt_dev_mode",
  MUSIC: {
    VOLUME: 0.45,
    CROSSFADE_MS: 600,
    SYNC_THRESHOLD_SEC: 0.04,
    NOW_PLAYING_DURATION_MS: 3000,
    // Danh sách nhạc nền tách riêng từng bài (normal khi có Boss, underscore khi không có Boss)
    TRACKS: [
      {
        id: "ablaze",
        title: "Ablaze",
        normalSrc: "audio/tracks/ablaze/normal.mp3",
        underscoreSrc: "audio/tracks/ablaze/underscore.mp3"
      },
      {
        id: "bewitched",
        title: "Bewitched",
        normalSrc: "audio/tracks/bewitched/normal.mp3",
        underscoreSrc: "audio/tracks/bewitched/underscore.mp3"
      },
      {
        id: "dead-center",
        title: "Dead Center",
        normalSrc: "audio/tracks/dead-center/normal.mp3",
        underscoreSrc: "audio/tracks/dead-center/underscore.mp3"
      },
      {
        id: "death-sentence",
        title: "Death Sentence",
        normalSrc: "audio/tracks/death-sentence/normal.mp3",
        underscoreSrc: "audio/tracks/death-sentence/underscore.mp3"
      },
      {
        id: "dissonant",
        title: "Dissonant",
        normalSrc: "audio/tracks/dissonant/normal.mp3",
        underscoreSrc: "audio/tracks/dissonant/underscore.mp3"
      },
      {
        id: "dwellers-fury",
        title: "Dweller's Fury",
        normalSrc: "audio/tracks/dwellers-fury/normal.mp3",
        underscoreSrc: "audio/tracks/dwellers-fury/underscore.mp3"
      },
      {
        id: "imperishable-valour",
        title: "Imperishable Valour",
        normalSrc: "audio/tracks/imperishable-valour/normal.mp3",
        underscoreSrc: "audio/tracks/imperishable-valour/underscore.mp3"
      },
      {
        id: "powerplay",
        title: "Powerplay",
        normalSrc: "audio/tracks/powerplay/normal.mp3",
        underscoreSrc: "audio/tracks/powerplay/underscore.mp3"
      },
      {
        id: "voltaic-dispatch",
        title: "Voltaic Dispatch",
        normalSrc: "audio/tracks/voltaic-dispatch/normal.mp3",
        underscoreSrc: "audio/tracks/voltaic-dispatch/underscore.mp3"
      }
    ]
  }
};
