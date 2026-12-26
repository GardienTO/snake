export const FTag = {
	Sugar: 0,
	Red: 1,
	Leaf: 2,
	Small: 3,
	Nut: 4,
	Flower: 5,
	Agrume: 6,
	Green: 7,
	Liane: 8,
	Alien: 9,
	Berries: 10,
	Long: 11,
	Courge: 12,
	Poire: 13,
	Blue: 14,
	Apple: 15,
	Shit: 16,
	Orange: 17,
	Yellow: 18,
	Pink: 19,
};

export const BonusType = {
	BONUS_DYNAMITE: 0,
	BONUS_SCISSOR: 1,
	BONUS_CHEST: 2,
	BONUS_FLUTE: 3,
	BONUS_GUITAR: 4,
	BONUS_TRUMPET: 5,
	BONUS_RING: 6,
	BONUS_PILLULE: 7,
	BONUS_MOLECULE: 8,
	BONUS_BIG_MOLECULE: 9,
	BONUS_ROD: 10,
	BONUS_MATCHES: 11,
	BONUS_GRAIN: 12,
	BONUS_BELL: 13,
	BONUS_SHIELD: 14,
	BONUS_VIET: 15,
	BONUS_AMULET_RED: 16,
	BONUS_AMULET_GREEN: 17,
	BONUS_AMULET_BLUE: 18,
	BONUS_CARD: 19,
	BONUS_SHIELD_BLUE: 20,

	BONUS_GETA: 21,
};

export const ControlType = {
	CT_MOUSE: 0,
	CT_ORTHO: 1,
	CT_STANDARD: 2,
	CT_BRAIN: 3,
};
export const QueueType = {
	Q_STANDARD: { i: 0 },
	Q_RAINBOW: (spc, alpha) => ({ i: 1, spc, alpha }),
	Q_BONES: { i: 2 },
};
QueueType.Q_RAINBOW.i = 1;

export const DraftStep = {
	DST_WAIT: { i: 0 },
	DST_SUBSCRIBE: { i: 1 },
	DST_DRAFT: { i: 2 },
	DST_PLAY: (players) => ({ i: 3, players }),
};
DraftStep.DST_PLAY.i = 3;

export const DraftCmd = {
	CMD_HELLO: { i: 0 },
	CMD_CHOOSE: (t) => ({ i: 1, t }),
	CMD_PING: (id) => ({ i: 2, id }),
	CMD_SUBSCRIBE: (id) => ({ i: 3, id }),
};
DraftCmd.CMD_CHOOSE.i = 1;
DraftCmd.CMD_PING.i = 2;
DraftCmd.CMD_SUBSCRIBE.i = 3;

export const DraftMsg = {
	MSG_INIT: (cards, players) => ({ i: 0, cards, players }),
	MSG_PACK: (a, to, expiry) => ({ i: 1, a, to, expiry }),
	MSG_PICK: (type, by) => ({ i: 2, type, by }),
	MSG_PASS: (pid, to, cards) => ({ i: 3, pid, to, cards }),
	MSG_NEW_PLAYER: (data) => ({ i: 4, data }),
	MSG_END_DRAFT: { i: 5 },
	MSG_MULTI: (m) => ({ i: 6, m }),
	MSG_PINGED: (id) => ({ i: 7, id }),
	MSG_OK: { i: 8 },
	MSG_ABORTED: { i: 9 },
	MSG_SUBSCRIBE: (ok, nomoney, full) => ({ i: 10, ok, nomoney, full }),
};
DraftMsg.MSG_INIT.i = 0;
DraftMsg.MSG_PACK.i = 1;
DraftMsg.MSG_PICK.i = 2;
DraftMsg.MSG_PASS.i = 3;
DraftMsg.MSG_NEW_PLAYER.i = 4;
DraftMsg.MSG_MULTI.i = 6;
DraftMsg.MSG_PINGED.i = 7;
DraftMsg.MSG_SUBSCRIBE.i = 10;
export const ShopRequestType = {
	CRT_SINGLE: 0,
	CRT_PACK: 1,
	CRT_TICKET: 2,
};

export const BazarRequest = {
	BRT_NO: 0,
	BRT_MORE: 1,
	BRT_OK: 2,
};

export const ScoreSection = {
	SS_FRIENDS: { i: 0 },
	SS_GROUP: (name) => ({ i: 1, name }),
	SS_ARCHIVE: { i: 2 },
	SS_TOP: { i: 3 },
	SS_MY_DRAFT: { i: 4 },
	SS_DRAFT: (id, n) => ({ i: 5, id, n }),
	SS_RAINBOW: { i: 6 },
};
ScoreSection.SS_GROUP.i = 1;
ScoreSection.SS_DRAFT.i = 5;
