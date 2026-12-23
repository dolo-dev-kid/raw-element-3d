
const express=require('express');const path=require('path');const crypto=require('crypto');
let MongoClient;try{({MongoClient}=require('mongodb'))}catch(e){}
const app=express();app.use(express.json());app.use(express.static(path.join(__dirname,'public')));
const APP={"name": "Raw Element 3D", "slug": "raw-element-3d", "db": "raw_element_3d", "items": [["Legendary Rolling Tray \u2014 3D Print", 34], ["Custom Grinder + Stash Jar Set", 49], ["Crown Ashtray \u2014 3D Print", 24], ["Custom Character Figure", 89], ["Full Smoke Kit \u2014 3D Print Set", 89]]};
let db=null;const mem={orders:[],bookings:[],testers:[]};
async function connect(){if(!process.env.MONGODB_URI||!MongoClient)return;try{const c=new MongoClient(process.env.MONGODB_URI);await c.connect();db=c.db(process.env.MONGODB_DB||APP.db);console.log('mongo connected')}catch(e){console.error('mongo failed',e.message)}}
connect();
async function save(coll,doc){doc._id=crypto.randomUUID();doc.createdAt=new Date().toISOString();doc.status='pending';if(db)await db.collection(coll).insertOne({...doc});else mem[coll].push(doc);return doc}
async function list(coll){if(db)return db.collection(coll).find({}).sort({createdAt:-1}).limit(200).toArray();return [...mem[coll]].reverse()}
function pinOk(req){const pin=process.env.ADMIN_PIN;if(!pin)return false;const given=req.headers['x-admin-pin']||'';const a=Buffer.from(String(given)),b=Buffer.from(String(pin));return a.length===b.length&&crypto.timingSafeEqual(a,b)}
function admin(req,res,next){if(!process.env.ADMIN_PIN)return res.status(503).json({error:'Admin not configured — set ADMIN_PIN in Render Environment'});if(!pinOk(req))return res.status(401).json({error:'Wrong PIN — check ADMIN_PIN in Render Environment'});next()}
app.get('/health',(req,res)=>res.json({ok:true,app:APP.slug,db:db?'connected':'memory-fallback',adminConfigured:!!process.env.ADMIN_PIN}));
app.get('/api/items',(req,res)=>res.json(APP.items.map(([name,price],i)=>({id:i+1,name,price}))));
app.post('/api/orders',async(req,res)=>{const{name,contact,item}=req.body||{};if(!name||!contact||!item)return res.status(400).json({error:'name, contact, item required'});res.json(await save('orders',{name,contact,item,note:'Awaiting payment confirmation — no auto-charge'}))});
app.post('/api/bookings',async(req,res)=>{const{name,contact,details}=req.body||{};if(!name||!contact)return res.status(400).json({error:'name and contact required'});res.json(await save('bookings',{name,contact,details:details||''}))});
app.post('/api/testers',async(req,res)=>{const{name,email}=req.body||{};if(!email)return res.status(400).json({error:'Google email required for closed test'});res.json(await save('testers',{name:name||'',email}))});
app.get('/admin',(req,res)=>res.sendFile(path.join(__dirname,'public','admin.html')));
app.get('/api/admin/stats',admin,async(req,res)=>{const[o,b,t]=await Promise.all([list('orders'),list('bookings'),list('testers')]);res.json({orders:o.length,bookings:b.length,testers:t.length,testerGoal:12})});
app.get('/api/admin/:coll',admin,async(req,res)=>{if(!['orders','bookings','testers'].includes(req.params.coll))return res.status(404).json({error:'not found'});res.json(await list(req.params.coll))});
const port=process.env.PORT||3000;app.listen(port,()=>console.log(APP.name,'listening',port));
