import { Lang } from '../common/Lang.js';
import { CardType } from '../common/CardType.js';
import { Obj, int, random } from '../common/compat.js';
import { Gfx } from './Gfx.js';
import { Collection } from './Collection.js';
import { GridFitType, Lib, TextField, TextFormatAlign } from '../flash/index.js';
import { PixSprite } from '../pix/index.js';
import { Snk } from '../common/Snk.js';

export class Main extends Obj{
	static root = null;
	static price = null;
	static mcw = 300;
	static mch = 120;
	static domain = null;
	static data = null;

	static main(p) {
		Lang.init();

		Main.domain = p.dom ;

		Main.data = p.data;

		if( Main.data == 1586 ) {
			const cons = Object.keys(CardType);
			Main.data = {
				_priceCard:50,
				_pricePack:460,
				_priceTicket:10,
				_tickets:0,
				_totalTickets:0,
				_cards:[],
				_deal:{ _card:CardType.BUCKET, _price:8 },
				_lotteryCard:CardType.BUCKET,
				_lotteryWinner:{_name:"bumdum",_url:"http://www.frutiparc.com"},
			};

			for (let id = 0; id < 100; id++) {
				let num = 0;
				for (let i = 0; i < 30; i++) if( random(10) < 3 ) num++;
				Main.data._cards.push( { _type:CardType[cons[id]],_num:num } );
			}
		}

		Gfx.init();

		const mc = new Collection();
		Lib.current.addChild(mc);
		mc.scaleX = mc.scaleY = 2;
	}

	static getField(color = 0xFFFFFF,size = 10,align = 0,font = "04b03") {
		const field = new TextField();
		field.selectable = true;
		field.embedFonts = true;
		field.gridFitType = GridFitType.PIXEL;
		const tf = field.getTextFormat();
		tf.color = color;
		tf.font = font;
		tf.size = size;
		tf.align = [TextFormatAlign.LEFT, TextFormatAlign.CENTER, TextFormatAlign.RIGHT][align + 1];
		field.defaultTextFormat = tf;
		field.selectable = false;
		return field;
	}

	static getEnum(en,n) {
			return en[Object.keys(en)[n]];
	}

	static getLoadingBox() {
		const box = new PixSprite();
		box.setAnim( Gfx.main.getAnim("loading_bar") );

		const f = Snk.getField(0xFFFFFF, 8, -1, "nokia");
		f.text = Lang.LOADING;
		f.width = f.textWidth + 3;
		f.x = -int(f.width * 0.5);
		f.y = - 15;
		box.addChild(f);

		return box;
	}

	static addCard(t) {
		let obj = null;
		for (const o of Main.data._cards) {
			if( o._type == t ) {
				obj = o;
				break;
			}
		}
		if( obj == null ) {
			obj = { _type:t, _num:0 };
			Main.data._cards.push(obj);
		}
		obj._num++;
	}
}
