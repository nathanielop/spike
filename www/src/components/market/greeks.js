import formatGreek from '#src/functions/format-greek.js';

export default ({ values, quantity = 1 }) => (
  <dl
    className='option-greeks'
    aria-label={quantity === 1 ? 'Contract Greeks' : 'Position Greeks'}
  >
    {[
      ['delta', 'Δ Delta', 'Per credit of spot'],
      ['gamma', 'Γ Gamma', 'Delta change per credit of spot'],
      ['theta', 'Θ Theta', 'Per game'],
      ['vega', 'ν Vega', 'Per point of IV']
    ].map(([field, label, title]) => (
      <div key={field} title={title}>
        <dt>{quantity > 1 ? 'Net ' + label[0] : label}</dt>
        <dd>{formatGreek(values[field] * quantity)}</dd>
      </div>
    ))}
  </dl>
);
