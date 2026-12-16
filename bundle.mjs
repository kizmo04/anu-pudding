import {readFileSync,writeFileSync} from 'node:fs'
const read = path => readFileSync(path,'utf8')
const embedPhotos=html=>html.replace(/(guide\/[a-z]+\.jpg)(?:\?v=\d+)?/g,(_,file)=>'data:image/jpeg;base64,'+readFileSync(file).toString('base64'))
writeFileSync('Anu-Pudding.html', embedPhotos(read('index.html')
  .replace('url(Jua.ttf)', 'url(data:font/ttf;base64,'+readFileSync('Jua.ttf').toString('base64')+')')
  .replace('<script src="three.min.js"></script>', () => '<script>\n'+read('three.min.js')+'\n</script>\n<!--\n'+read('THREE-LICENSE.txt')+'\n-->')
  .replace('<script src="studio.js?v=4"></script>', () => '<script>\n'+read('studio.js')+'\n</script>')
  .replace('<script src="records.js?v=5"></script>', () => '<script>\n'+read('records.js')+'\n</script>')
  .replace('<script src="battle.js?v=2"></script>', () => '<script>\n'+read('battle.js')+'\n</script>')
  .replace('<script src="game.js?v=10"></script>', () => '<script>\n'+read('game.js')+'\n</script>\n<!--\n'+read('OFL.txt')+'\n-->')))

// Static host upload with index.html at the archive root.
import {mkdirSync,copyFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
mkdirSync('dist',{recursive:true})
copyFileSync('Anu-Pudding.html','dist/index.html')
execFileSync('zip',['-q','-X','../Anu-Pudding-web.zip','index.html'],{cwd:'dist'})
