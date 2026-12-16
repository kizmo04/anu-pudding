import {readFileSync,writeFileSync} from 'node:fs'
const read = path => readFileSync(path,'utf8')
writeFileSync('Anu-Pudding.html', read('index.html')
  .replace('url(Jua.ttf)', 'url(data:font/ttf;base64,'+readFileSync('Jua.ttf').toString('base64')+')')
  .replace('<script src="three.min.js"></script>', () => '<script>\n'+read('three.min.js')+'\n</script>\n<!--\n'+read('THREE-LICENSE.txt')+'\n-->')
  .replace('<script src="studio.js"></script>', () => '<script>\n'+read('studio.js')+'\n</script>')
  .replace('<script src="game.js?v=2"></script>', () => '<script>\n'+read('game.js')+'\n</script>\n<!--\n'+read('OFL.txt')+'\n-->'))

// Static host upload with index.html at the archive root.
import {mkdirSync,copyFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
mkdirSync('dist',{recursive:true})
copyFileSync('Anu-Pudding.html','dist/index.html')
execFileSync('zip',['-q','-X','../Anu-Pudding-web.zip','index.html'],{cwd:'dist'})
