import { Modal, Button } from "./ui/Primitives";
import LocationArtwork from "./LocationArtwork";
export default function WelcomePanel({ onClose }: { onClose: () => void }) {
  return (
    <Modal title="Welcome to the incubator." onClose={onClose}>
      <div className="modal-body welcome-body">
        <LocationArtwork className="welcome-location" />
        <span className="eyebrow">SILICON VALLEY. QUESTIONABLE DECISIONS.</span>
        <h3>
          You have $100,000.
          <br />
          And absolutely no business model.
        </h3>
        <p>
          A garage, an empty payroll, and a mentor who already owns ten percent.
          Build AI products, outsmart your rivals, and survive long enough to
          call it a success story.
        </p>
        <div className="welcome-steps">
          <div>
            <span>01</span>
            <p>
              <strong>Build something that works.</strong>Start a project yourself or hire a team. Each new product line reaches a different audience.
            </p>
          </div>
          <div>
            <span>02</span>
            <p>
              <strong>Keep the humans operational.</strong>Cover payroll with subscriptions and contracts. Investors are optional.
            </p>
          </div>
          <div>
            <span>03</span>
            <p>
              <strong>Press play. Embrace the chaos.</strong>Time starts paused.
              Space starts the clock. A campaign day takes 24 seconds at 1×. The game menu also offers quick play.
            </p>
          </div>
        </div>
        <Button variant="primary" icon="arrow" onClick={onClose}>
          Let’s disrupt something
        </Button>
      </div>
    </Modal>
  );
}
