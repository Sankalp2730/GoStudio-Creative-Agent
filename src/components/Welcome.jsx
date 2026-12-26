import { Clapperboard, Image as ImageIcon, Mountain, Wand2 } from "lucide-react";

const STARTERS = [
  {
    icon: ImageIcon,
    label: "Editorial product image",
    text: "A premium editorial product photograph of a matte black perfume bottle on sculptural stone, warm directional studio light, subtle reflections. Two takes.",
  },
  {
    icon: Clapperboard,
    label: "Cinematic travel film",
    text: "A 5 second cinematic aerial video drifting over the Amalfi coastline at golden hour, gentle camera movement, shimmering sea.",
  },
  {
    icon: Mountain,
    label: "Dreamlike landscape",
    text: "A surreal landscape with enormous translucent flowers growing through misty mountains at sunrise, painterly realism, delicate pastel palette.",
  },
];

export function Welcome({ onPick, onUpload }) {
  return (
    <section className="welcome">
      <h1>
        Imagine it. <em>Bring it to life.</em>
      </h1>
      <p>
        Describe an image or video in your own words. Each result gets a frame number, so you can ask for changes like
        “make frame 2 warmer”.
      </p>
      <div className="starters">
        {STARTERS.map(({ icon: Icon, label, text }) => (
          <button key={label} onClick={() => onPick(text)}>
            <Icon />
            <b>{label}</b>
            <span>{text}</span>
          </button>
        ))}
        <button onClick={() => onUpload("Replace the background with ")}>
          <Wand2 />
          <b>Edit your own photo</b>
          <span>Choose a photo, then say what should change.</span>
        </button>
      </div>
    </section>
  );
}
