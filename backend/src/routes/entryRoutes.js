const express=require('express');const auth=require('../middleware/authMiddleware');const role=require('../middleware/requireRole');const access=require('../middleware/requireChildAccess');const service=require('../services/entryService');
const router=express.Router();router.use(auth);
router.get('/:childId/entries',role('parent','specialist'),access,(req,res)=>res.json({entries:service.listEntries(req.child.id)}));
router.post('/:childId/entries',role('specialist'),access,(req,res)=>{try{return res.status(201).json({entry:service.createEntry(req.child.id,req.user.id,req.body)});}catch(e){if(e instanceof service.EntryError)return res.status(e.status).json({error:e.message});throw e;}});
router.put('/:childId/entries/:entryId',role('specialist'),access,(req,res)=>{const id=Number(req.params.entryId);if(!Number.isInteger(id)||id<1)return res.status(404).json({error:'Gözlem notu bulunamadı'});try{const entry=service.updateEntry(req.child.id,id,req.body);if(!entry)return res.status(404).json({error:'Gözlem notu bulunamadı'});return res.json({entry});}catch(e){if(e instanceof service.EntryError)return res.status(e.status).json({error:e.message});throw e;}});
module.exports=router;
