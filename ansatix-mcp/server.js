import fs from 'node:fs';
import express from 'express';
import {z} from 'zod';
import {McpServer} from '@modelcontextprotocol/sdk/server/mcp.js';
import {StreamableHTTPServerTransport} from '@modelcontextprotocol/sdk/server/streamableHttp.js';
const D=JSON.parse(fs.readFileSync(new URL('./data.json',import.meta.url)));
const LV=['A1','A2','B1','B2','C1','C2'],level=z.enum(LV);
const out=o=>({content:[{type:'text',text:JSON.stringify(o)}]});
const fail=m=>({isError:true,content:[{type:'text',text:m}]});
const brief=l=>({id:l.id,title:l.title,level:l.level});
const byId=id=>D.lessons.find(l=>l.id===id);
const shuffle=a=>a.map(v=>[Math.random(),v]).sort((x,y)=>x[0]-y[0]).map(v=>v[1]);
function build(){
  const s=new McpServer({name:'ansatix',version:'1.0.0'},{instructions:'ANSATIX English lessons for Karakalpak speakers. Search the curriculum, read the lesson, teach very simply, then generate_exercise and check_answer. Say which facts come from ANSATIX and which are your own.'});
  const tool=(name,description,inputSchema,fn)=>s.registerTool(name,{description,inputSchema,annotations:{readOnlyHint:true}},async a=>{console.log(new Date().toISOString(),name);return fn(a)});
  tool('search_curriculum','Find grammar lessons by title or level.',{query:z.string().max(80).optional(),level:level.optional()},({query='',level})=>out(D.lessons.filter(l=>(!level||l.level===level)&&l.title.toLowerCase().includes(query.toLowerCase())).map(brief)));
  tool('get_lesson','Full ANSATIX lesson by id, without answer keys.',{id:z.number().int()},({id})=>{const l=byId(id);if(!l)return fail('No such lesson');const{questions,...r}=l;return out(r)});
  tool('search_vocabulary','Search words by prefix, book or unit.',{query:z.string().max(40).optional(),book:z.number().int().min(1).max(6).optional(),unit:z.number().int().min(1).max(30).optional()},({query='',book,unit})=>out(D.words.filter(w=>w.word.startsWith(query.toLowerCase())&&(!book||w.book===book)&&(!unit||w.unit===unit)).slice(0,30)));
  tool('generate_exercise','Multiple choice questions for one lesson or a whole level (practice test). Answers are withheld.',{lesson_id:z.number().int().optional(),level:level.optional(),count:z.number().int().min(1).max(20).default(5)},({lesson_id,level,count})=>{const ls=lesson_id?[byId(lesson_id)].filter(Boolean):D.lessons.filter(l=>l.level===level);if(!ls.length)return fail('Give a valid lesson_id or level');return out(shuffle(ls.flatMap(l=>l.questions.map((q,i)=>{const[t,...o]=q.split('|');return{question_id:`${l.id}:${i}`,question:t,options:shuffle(o)}}))).slice(0,count))});
  tool('check_answer','Check a student answer.',{question_id:z.string().regex(/^\d+:\d+$/),answer:z.string().max(100)},({question_id,answer})=>{const[id,i]=question_id.split(':').map(Number),l=byId(id),q=l?.questions[i];if(!q)return fail('No such question');const right=q.split('|')[1];return out({correct:answer.trim().toLowerCase()===right.trim().toLowerCase(),right_answer:right,rule:l.formula,common_mistake:l.mistake})});
  tool('recommend_next_lesson','Next lesson after the ones the student says are done.',{completed_ids:z.array(z.number().int()).max(150),level:level.optional()},({completed_ids,level})=>{const l=D.lessons.find(l=>!completed_ids.includes(l.id)&&(!level||l.level===level));return out(l?brief(l):{done:true})});
  tool('get_learning_path','Ordered lessons from one level to another.',{from:level,to:level},({from,to})=>out(D.lessons.filter(l=>LV.indexOf(l.level)>=LV.indexOf(from)&&LV.indexOf(l.level)<=LV.indexOf(to)).map(brief)));
  tool('get_certificate_requirements','Rules of the ANSATIX certificate test.',{},()=>out({questions:40,total_points:100,pass_mark:85,where:'Only inside the ANSATIX website; AI assistants cannot issue certificates.'}));
  s.registerPrompt('teach_topic',{description:'Teach an ANSATIX topic',argsSchema:{topic:z.string()}},({topic})=>({messages:[{role:'user',content:{type:'text',text:`Teach me "${topic}" with ANSATIX: find the lesson, explain it very simply in Karakalpak, then quiz me one question at a time.`}}]}));
  return s;
}
const app=express();app.set('trust proxy',1);app.use(express.json({limit:'50kb'}));
const hits=new Map();setInterval(()=>hits.clear(),60000).unref();
app.all('/mcp',async(req,res)=>{
  const n=(hits.get(req.ip)||0)+1;hits.set(req.ip,n);if(n>120)return res.status(429).send('Too many requests');
  if(req.method!=='POST')return res.status(405).send('Use POST');
  const s=build(),t=new StreamableHTTPServerTransport({sessionIdGenerator:undefined});
  res.on('close',()=>{t.close();s.close()});
  try{await s.connect(t);await t.handleRequest(req,res,req.body)}catch(e){console.error(e);if(!res.headersSent)res.status(500).send('Server error')}
});
app.get('/',(q,r)=>r.send('ANSATIX MCP server. Endpoint: /mcp'));
export const server=app.listen(process.env.PORT||3000,()=>console.log('ANSATIX MCP ready'));
