import { bind } from '../../common/compat.js';
import { Lang } from '../../common/Lang.js';
import { Browser } from '../Browser.js';
import { Favorites } from './Favorites.js';

export class Build extends Browser {
	construct(data) {
		super.construct(data);

		this.initNav();

		this.action = bind(this, this.updateSelection);

		const handOk = this.checkHand();
		if(data._plays < 10 && handOk ) this.initScroller(Lang.BROWSER_TUTO);
		if( handOk ) this.favorites = new Favorites(data._favorites);
		else this.displayWarning(Lang.BROWSER_NO_CARD);
	}
}
