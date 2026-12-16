import { officeStory } from "../store/storyMilestones";
import CharacterPortrait from "./CharacterPortrait";
import { RivalReply, Stars } from "./ValleyNews";
import { useEffect } from "react";
import { useGameStore } from "../store/gameStore";
import LaunchArt from "./LaunchArt";
import { getCharacter, type StoryMilestone } from "../data/characters";
import { Modal, Badge, Button } from "./ui/Primitives";

function rewardText({ reward }: StoryMilestone) {
  return [
    reward?.money && `+$${reward.money.toLocaleString()}`,
    reward?.reputation && `+${reward.reputation} REP`,
  ].filter(Boolean).join(" · ");
}

function AdditionalStories({ stories }: { stories?: StoryMilestone[] }) {
  return stories?.map(story => {
    const dialogue = story.characterDialogue;
    return <details className="story-recap" key={story.id}>
      <summary>{story.title}{story.reward && ` · ${rewardText(story)}`}</summary>
      <p>{story.description}</p>
      {dialogue && <blockquote>{getCharacter(dialogue.characterId)?.name} “{dialogue.text}”</blockquote>}
    </details>;
  });
}

export default function StoryNotification() {
  const active = useGameStore((s) => s.activeStoryMilestone);
  const size = useGameStore((s) => s.office.size);
  const company = useGameStore((s) => s.companyName);
  const product = useGameStore((s) => s.shippedProducts[0]);
  const sync = useGameStore((s) => s.syncStoryMilestones);
  const dismiss = useGameStore((s) => s.dismissStoryMilestone);
  const money = useGameStore((s) => s.money);
  const reputation = useGameStore((s) => s.reputation);
  const employees = useGameStore((s) => s.employees.length);
  const projects = useGameStore((s) => s.totalProjectsCompleted);
  const research = useGameStore(
    (s) => s.researchNodes.filter((n) => n.completed).length,
  );
  useEffect(() => {
    sync();
  }, [money, reputation, employees, projects, research, sync]);
  if (!active) return null;
  const milestone = officeStory(active, size, company);
  const recaps = active.additional?.map(story => officeStory(story, size, company));
  if (milestone.id === "first-ship" && product) {
    return (
      <Modal title="First launch" onClose={dismiss}>
        <div className="modal-body launch-report">
          <LaunchArt />
          <span className="eyebrow">MISSION COMPLETE · +{milestone.reward?.reputation} REP</span>
          <h3>{product.name} is live!</h3>
          {product.reception ? (
            <div className="first-review">
              <Stars score={product.reception.stars} />
              <p>“{product.reception.reviews[0].text}”</p>
              <RivalReply review={product.reception} />
            </div>
          ) : <p>{milestone.characterDialogue?.text}</p>}
          <dl className="launch-stats">
            {product.launchRevenue != null && <div><dt>Launch sales</dt><dd>${product.launchRevenue.toLocaleString()}</dd></div>}
            <div><dt>Base income</dt><dd>${product.dailyRevenue}/day</dd></div>
            {product.quality != null && <div><dt>Quality</dt><dd>{product.quality.toFixed(1)}/10</dd></div>}
          </dl>
          {product.reception && <p>Earned {product.reception.shareGain.toFixed(2)} market share points. Follow up in Projects.</p>}
          <AdditionalStories stories={recaps} />
          <Button variant="primary" icon="arrow" onClick={dismiss}>Back to building</Button>
        </div>
      </Modal>
    );
  }
  const character = milestone.characterDialogue
    ? getCharacter(milestone.characterDialogue.characterId)
    : null;
  return (
    <Modal title={milestone.title} onClose={dismiss}>
      <div className="modal-body">
        <Badge tone="amber">A CHAPTER IN YOUR ORIGIN STORY{milestone.reward && ` · ${rewardText(milestone)}`}</Badge>
        <p style={{ marginTop: 20 }}>{milestone.description}</p>
        {character && milestone.characterDialogue && (
          <div className="mentor-card" style={{ margin: "20px 0" }}>
            <div className="mentor-heading">
              <CharacterPortrait id={character.id} name={character.name} className="character-portrait--story" />
              <div>
                {character.name}
                <small>{character.role}</small>
              </div>
            </div>
            <blockquote>“{milestone.characterDialogue.text}”</blockquote>
          </div>
        )}
        <AdditionalStories stories={recaps} />
        <Button variant="primary" icon="arrow" onClick={dismiss}>
          Back to building
        </Button>
      </div>
    </Modal>
  );
}
