import { money } from '../chama.js'

/** The merry-go-round: everyone in the circle, with this meeting's receiver marked. */
export default function Ring({ members, receiver, paid, amount, caption }) {
  const size = members.length > 14 ? 15 : members.length > 10 ? 19 : 23
  return (
    <svg className="ring" viewBox="0 0 320 320" role="img" aria-label={`${receiver ? `${receiver.name}: ` : ''}${caption}, ${money(amount)}`}>
      <circle cx="160" cy="160" r="125" className="track" />
      {members.map((member, index) => {
        const angle = index / members.length * 2 * Math.PI - Math.PI / 2
        const [x, y] = [160 + 125 * Math.cos(angle), 160 + 125 * Math.sin(angle)]
        const current = member.id === receiver?.id
        return (
          <g key={member.id} className={current ? 'seat current' : paid(member) ? 'seat paid' : 'seat'}>
            <circle cx={x} cy={y} r={current ? size + 6 : size} />
            <text x={x} y={y} style={{ fontSize: size * 0.7 }}>{member.name.slice(0, 2)}</text>
          </g>
        )
      })}
      <text x="160" y="132" className="who">{receiver ? receiver.name.length > 14 ? `${receiver.name.slice(0, 13)}…` : receiver.name : ''}</text>
      <text x="160" y="166" className="amount">{money(amount)}</text>
      <text x="160" y="192" className="caption">{caption}</text>
    </svg>
  )
}
