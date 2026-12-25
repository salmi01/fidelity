import {it,expect} from "vitest";
import sharp from "sharp";
import { publicValues, profileRows, shopProfileInput, firstNameInput } from "../../src/modules/merchants/profile";
import { cardProgress,stampPath } from "../../src/modules/cards/display";
import { stampImage } from "../../src/modules/cards/stamp-art";

it("normalise les coordonnées choisies et garde les champs masqués privés",()=>{
  const entry = (value:string,visible=true)=>({value,visible});
  const profile = shopProfileInput.parse({whatsapp:entry("06 12 34 56 78"),phone:entry("00212512345678",false),
    maps:entry("https://maps.app.goo.gl/shop")});
  expect(profile.phone?.value).toBe("+212512345678");
  expect(profileRows(publicValues(profile)).map(row=>row.href)).toEqual(["https://wa.me/212612345678","https://maps.app.goo.gl/shop"]);
  expect(profileRows(publicValues({}))).toEqual([]);
  for (const invalid of [{maps:entry("https://example.com/maps")},{website:entry("http://site.ma")},
    {phone:entry("001")},{hours:entry("x".repeat(181))},{description:entry("<test>")}]) {
    expect(shopProfileInput.safeParse(invalid).success).toBe(false);
  }
  for (const name of ["","عبد الله","Léa"]) expect(firstNameInput.safeParse(name).success).toBe(true);
  for (const name of ["A".repeat(21),"<name>"]) expect(firstNameInput.safeParse(name).success).toBe(false);
});

it("calcule tous les états depuis le solde et mutualise les onze images d’un seuil de dix",async()=>{
  for(const [balance,filled,gifts] of [[0,0,0],[1,1,0],[9,9,0],[10,10,1],[12,2,1],[0,0,0]] as const){
    expect(cardProgress(balance,10)).toMatchObject({filled,rewardsAvailable:gifts,counter:filled+" / 10"});
  }
  expect(cardProgress(99,100).remaining).toBe(1);
  const paths=new Set(Array.from({length:11},(_,i)=>stampPath("#006555",10,i)));
  expect(paths.size).toBe(11);
  expect(paths.has("/brand/stamps/v1-006555-10-0.png")).toBe(true);
  for (const size of ["hero",1,2,3] as const) {
    const image=stampImage("#006555",10,9,size);
    expect(stampImage("#006555",10,9,size)).toBe(image);
    const bytes=await image;
    expect(bytes.length).toBeLessThan(100000);
    expect(await sharp(bytes).metadata()).toMatchObject({format:"png",width:size==="hero"?1032:size*375,height:size==="hero"?336:size*144});
  }
  expect((await stampImage("#006555",10,10,1)).equals(await stampImage("#006555",10,9,1))).toBe(false);
});
