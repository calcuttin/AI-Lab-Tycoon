export const workspaceOptions={
  desk:[
    {name:"Original",chapter:0,color:"#b98a5c"},
    {name:"Pale ash",chapter:0,color:"#dfc99b"},
    {name:"Walnut",chapter:1,color:"#865237"},
    {name:"Smoked oak",chapter:4,color:"#48362e"},
  ],
  keepsake:[
    {name:"Journal",chapter:0},
    {name:"Succulent",chapter:1},
    {name:"Prototype",chapter:2},
    {name:"Launch trophy",chapter:3},
    {name:"Founder's globe",chapter:6},
  ],
  office:[
    {name:"Original",chapter:0,color:"#737d77"},
    {name:"Pacific",chapter:2,color:"#356870"},
    {name:"Redwood",chapter:4,color:"#96543c"},
    {name:"Midnight",chapter:5,color:"#383952"},
  ],
} as const;

export type Workspace={ [K in keyof typeof workspaceOptions]:typeof workspaceOptions[K][number]["name"] };
export const standardWorkspace:Workspace={desk:"Original",keepsake:"Journal",office:"Original"};

export function workspaceFor(chapters:number,choice?:Partial<Workspace>):Workspace{
  const result={...standardWorkspace};
  for(const key of Object.keys(result) as (keyof Workspace)[]){
    const name=choice?.[key];
    if(name && workspaceOptions[key].some(o=>o.name===name && chapters>=o.chapter))
      Object.assign(result,{[key]:name});
  }
  return result;
}
