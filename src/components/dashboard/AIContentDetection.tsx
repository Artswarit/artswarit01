import { Brain, Sparkles, Wand2, ShieldCheck, Microscope } from "lucide-react";

const AIContentDetection = () => {
  return (
    <div className="flex flex-col items-center justify-center p-8 sm:p-20 text-center min-h-[500px] bg-muted/20 rounded-[3rem] border border-primary/5 shadow-inner">
      <div className="relative group mb-10">
        <div className="absolute inset-0 bg-primary/20 blur-3xl rounded-full group-hover:bg-primary/30 transition-[background-color,border-color,color,fill,stroke] duration-700 animate-pulse" />
        <div className="relative bg-card p-8 rounded-[2.5rem] shadow-2xl border border-primary/10 transition-transform duration-500 group-hover:scale-110">
          <Brain className="h-16 w-16 sm:h-20 sm:w-20 text-primary" />
          <div className="absolute -top-2 -right-2 bg-primary text-primary-foreground p-2 rounded-full shadow-lg">
            <Sparkles className="h-4 w-4 animate-spin-slow" />
          </div>
        </div>
      </div>
      
      <div className="max-w-2xl space-y-6">
        <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-primary/10 text-primary text-xs font-black uppercase tracking-widest border border-primary/5 mb-2">
          Coming soon
        </div>
        <h2 className="text-3xl sm:text-5xl font-black tracking-tighter text-foreground leading-[1.1]">
          AI content <span className="text-brand-gradient">verification</span>
        </h2>
        <p className="text-sm sm:text-lg text-muted-foreground/70 font-medium leading-relaxed max-w-lg mx-auto">
          We're training advanced neural models to protect the Artswarit community by ensuring all platform content is human-created.
        </p>
        
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-12 py-8 border-y border-primary/5">
          <div className="flex flex-col items-center gap-3">
            <div className="p-3 rounded-2xl bg-primary/10 text-primary">
              <ShieldCheck className="h-6 w-6" />
            </div>
            <p className="text-xs font-black uppercase tracking-widest">Artist protection</p>
          </div>
          <div className="flex flex-col items-center gap-3">
            <div className="p-3 rounded-2xl bg-primary/10 text-primary">
              <Wand2 className="h-6 w-6" />
            </div>
            <p className="text-xs font-black uppercase tracking-widest">Model analysis</p>
          </div>
          <div className="flex flex-col items-center gap-3">
            <div className="p-3 rounded-2xl bg-primary/10 text-primary">
              <Microscope className="h-6 w-6" />
            </div>
            <p className="text-xs font-black uppercase tracking-widest">Deep scan</p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AIContentDetection;
