import { Event, IOErrorEvent, Loader, LoaderContext, Sprite, URLRequest } from '../flash/index.js';
import { bind, fields } from './compat.js';

export class Avatar extends Sprite{
	static {
		fields(this, {
			size: 0,
			loaded: 0,
			fdl: null,
		});
	}

	construct(size,url) {
		super.construct();
		this.size = size;
		this.loaded = 0;
		this.load(url);
	}

	load( url ) {
		const loadContext = new LoaderContext();
		loadContext.checkPolicyFile = true ;

		this.loaded = 0;
		this.fdl = new Loader();
		this.fdl.contentLoaderInfo.addEventListener( Event.COMPLETE, bind(this, this.onLoaded) );
		this.fdl.contentLoaderInfo.addEventListener( Event.INIT, bind(this, this.onLoaded) );
		this.fdl.contentLoaderInfo.addEventListener( IOErrorEvent.IO_ERROR, bind(this, this.error));
		this.fdl.load( new URLRequest(url), loadContext );
	}
	error(e) {
	}
	onLoaded(e) {
		this.loaded++;
		if( this.loaded == 2 ) {
			this.addChild(this.fdl);
			this.fdl.width = this.size;
			this.fdl.height = this.size;
		}
	}
}
