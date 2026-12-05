
import { memo, useCallback, useId, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Plus, X } from "lucide-react";

interface TagManagerProps {
  title: string;
  description: string;
  tags: string[];
  onAddTag: (tag: string) => void;
  onRemoveTag: (tag: string) => void;
  isEditing: boolean;
  colorClass?: string;
}

const TagManager = memo(({ title, description, tags, onAddTag, onRemoveTag, isEditing, colorClass = "bg-primary/10 text-primary" }: TagManagerProps) => {
  const [newTag, setNewTag] = useState("");
  const inputId = useId();

  const handleAddTag = useCallback(() => {
    if (newTag.trim() !== "") {
      onAddTag(newTag.trim());
      setNewTag("");
    }
  }, [newTag, onAddTag]);

  const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      e.preventDefault();
      handleAddTag();
    }
  }, [handleAddTag]);

  const handleRemoveTag = useCallback((tag: string) => {
    onRemoveTag(tag);
  }, [onRemoveTag]);

  return (
    <Card className="rounded-[2rem] border-border/40 shadow-xl shadow-black/5 bg-card/80 backdrop-blur-md overflow-hidden">
      <CardHeader className="p-6 sm:p-10 border-b border-border/10">
        <CardTitle className="text-xl sm:text-2xl font-black tracking-tight">{title}</CardTitle>
        <CardDescription className="text-sm font-medium">{description}</CardDescription>
      </CardHeader>
      <CardContent className="p-6 sm:p-10">
        <div className="flex flex-wrap gap-3 mb-8">
          {tags.map((tag) => (
            <div 
              key={tag} 
              className={`${colorClass} pl-4 pr-1.5 py-1.5 rounded-xl text-xs flex items-center gap-2 font-black uppercase tracking-widest shadow-sm border border-current/10 group transition-all hover:scale-[1.05]`}
            >
              <span>{tag}</span>
              {isEditing && (
                <button 
                  onClick={() => handleRemoveTag(tag)} 
                  className="hover:bg-destructive hover:text-destructive-foreground rounded-lg p-1.5 transition-[background-color,border-color,color,fill,stroke] flex items-center justify-center min-w-[36px] min-h-[36px]"
                  type="button"
                  aria-label={`Remove ${tag}`}
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
          ))}
          {tags.length === 0 && (
            <div className="text-sm font-medium text-muted-foreground py-4">Nothing here yet. Add a tag so clients can find this work.</div>
          )}
        </div>

        {isEditing && (
          <div className="space-y-2">
            <Label htmlFor={inputId} className="text-xs font-semibold uppercase tracking-[0.07em] text-muted-foreground">
              Add a tag
            </Label>
            <div className="flex gap-3">
              <Input
                id={inputId}
                value={newTag}
                onChange={(e) => setNewTag(e.target.value)}
                placeholder="e.g., Watercolour"
                onKeyDown={handleKeyDown}
                className="h-14 rounded-xl border-border/40 focus:border-primary/50 focus:ring-4 focus:ring-primary/5 text-base font-bold transition-[box-shadow,background-color,border-color,color,fill,stroke]"
              />
              <Button
                type="button"
                onClick={handleAddTag}
                aria-label="Add tag"
                className="h-14 w-14 rounded-xl shrink-0 bg-primary text-primary-foreground shadow-lg shadow-primary/20 hover:scale-[1.05] active:scale-[0.95] transition-[transform]"
              >
                <Plus className="h-6 w-6" />
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
});

TagManager.displayName = "TagManager";

export default TagManager;
