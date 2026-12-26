import { Gfx } from '../Gfx.js';
import { Snk } from '../../common/Snk.js';
import { Lang } from '../../common/Lang.js';
import { fields, int } from '../../common/compat.js';
import { Main } from '../Main.js';
import { Element } from '../../pix/index.js';
import { GfxCard } from '../../common/GfxCard.js';
import { Data } from '../../common/Data.js';
import { Module } from '../Module.js';

export class Lottery extends Module{
	static {
		fields(this, {
			desc: null,
		});
	}

	static BY = 42;
	static BH = 80;
	static FH = 12;

	construct( ) {
		super.construct();

		const g = this.graphics;
		g.beginFill(Gfx.col("green_0",-10));
		g.drawRect(0, Lottery.BY, this.mcw, Lottery.BH);
		g.drawRect(0, this.mch-Lottery.FH, this.mcw, Lottery.FH);

		let f = Snk.getField(Gfx.col("green_0",30), 8, -1, "nokia" );

		f.width = 180;
		f.height = 80;
		f.multiline = true;
		f.wordWrap = true;
		this.addChild(f);
		this.desc = f;
		this.setDesc(Lang.LOTTERY_DESC);

		const field = Snk.getField(Gfx.col("green_0", 50), 20, -1, "upheaval");
		field.text = Lang.COLLECTION_TITLE_LOTTERY;
		field.width = field.textWidth+4;
		field.x = int((this.mcw - field.width) * 0.5);
		this.addChild(field);

		f = Snk.getField(Gfx.col("green_0",50), 8, -1, "nokia" );
		f.y = this.mch - (Lottery.FH+1);
		f.x = 2;
		f.width = 200;
		f.htmlText = Lang.YESTERDAY_WINNER+"<font color='#FFFFFF'><a href='"+ Main.data._lotteryWinner._url+"'>" + Main.data._lotteryWinner._name+"</a></font>";
		this.addChild(f);

		const el = new Element();
		el.drawFrame( Gfx.collection.get(1, "perso"), 1, 1);
		el.x = this.mcw;
		el.y = this.mch;
		this.addChild(el);

		this.displayCard();
	}

	setDesc(str) {
		this.desc.text = str;
		this.desc.width = 200;
		this.desc.height = this.desc.textHeight+4;
		this.desc.x = int((this.mcw - this.desc.width) * 0.5) - 30;
		this.desc.y = Lottery.BY + Lottery.BH + int((76 - this.desc.height) * 0.5);
	}

	displayCard() {
		const card = new GfxCard(2);
		card.setType(Main.data._lotteryCard);
		card.x = 48;
		card.y = Lottery.BY+40;
		card.coef = 0.25;
		card.majSprite();

		card.onOver( this.setDesc.bind(this, Data.TEXT[Main.data._lotteryCard].desc) );
		card.onOut( this.setDesc.bind(this, Lang.LOTTERY_DESC) );

		const first = Snk.getField(0xFFFFFF, 20, -1, "upheaval" );
		first.text = Lang.DAILY_CARD;
		first.width = first.textWidth;
		first.x = card.x + 30;
		first.y = card.y -34;

		const d = Main.data;
		const a = Lang.LOTTERY_STATS;

		let c = 0.0 ;
		if( d._tickets > 0 && d._totalTickets > 0 ) c = d._tickets / d._totalTickets;

		const b = [ d._tickets, d._totalTickets, c*100 ];

		for (let id = 0; id < 3; id++) {
			const title = Snk.getField(0xFFFFFF, 8, -1, "nokia" );
			title.text = a[id];
			title.x = first.x;
			title.y = first.y + (id+1) * 12 + 10;

			const val = Snk.getField(0xFFFFFF, 8, -1, "nokia" );
			val.x = title.x + 100;
			val.y = title.y;
			val.text = String(b[id]);
			val.width = val.textWidth + 4;
			if( id == 2 ) {
				let str = val.text;
				const a = str.split(".");
				if(a.length > 1) {
					a[1] = a[1].substr(0, 2);
					str = a.join(".");
				}
				val.text = str + "%";
				val.width = val.textWidth + 4;
			}else {
				const icon = new Element();
				icon.drawFrame(Gfx.collection.get("ticket"), 0, 0 );
				icon.x = val.x + val.width ;
				icon.y = val.y + 2 ;
				this.addChild(icon);
			}

			this.addChild(title);
			this.addChild(val);
		}

		this.addChild(first);
		this.addChild(card);
	}
}
