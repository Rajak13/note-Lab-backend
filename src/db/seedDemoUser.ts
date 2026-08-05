import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { eq } from 'drizzle-orm';
import { db } from './index.js';
import { users, experiments, folders } from './schema.js';
import { createAllDatabaseTables } from './migrateTables.js';

export async function seedDemoUser() {
  try {
    // ── Ensure all Drizzle PostgreSQL tables exist first ──
    await createAllDatabaseTables();

    console.log('🌱 Seeding NoteLab demo user and rich scientific notebooks...');

    const demoEmail = 'demo@notelab.app';
    const hashedPassword = await bcrypt.hash('DemoPass123!', 10);

    let [existingUser] = await db.select().from(users).where(eq(users.email, demoEmail));

    let userId: number;

    if (!existingUser) {
      const [newUser] = await db
        .insert(users)
        .values({
          fullName: 'Dr. Eleanor Vance',
          email: demoEmail,
          password: hashedPassword,
        })
        .returning();
      userId = newUser?.u_id;
      console.log(`✅ Created demo user Dr. Eleanor Vance (ID: ${userId})`);
    } else {
      userId = existingUser.u_id;
      console.log(`ℹ️ Demo user Dr. Eleanor Vance exists (ID: ${userId})`);
    }

    if (userId) {
      // Ensure folders exist for the demo user
      try {
        const existingFolders = await db.select().from(folders).where(eq(folders.userId, userId));
        if (existingFolders.length < 4) {
          await db.delete(folders).where(eq(folders.userId, userId));
          await db.insert(folders).values([
            { name: 'Organic Chemistry', color: '#C94A3C', userId },
            { name: 'Quantum Physics', color: '#4F46E5', userId },
            { name: 'Cellular Biology', color: '#059669', userId },
            { name: 'Neuroscience', color: '#D97706', userId },
          ]);
        }
      } catch (err) {
        console.warn('Folders table not created yet in PostgreSQL, skipping folder seed.');
      }

      // Ensure 5 rich demo notebooks exist
      try {
        const existingExps = await db.select().from(experiments).where(eq(experiments.userId, userId));
        if (existingExps.length < 5) {
          await db.delete(experiments).where(eq(experiments.userId, userId));
          await db.insert(experiments).values([
          {
            userId,
            title: 'Simple Distillation of Ethanol-Water Mixture',
            subject: 'Organic Chemistry',
            status: 'Active',
            hypothesis: 'Separation of ethanol (b.p. 78.37°C) from water (b.p. 100°C) via vapor phase condensation.',
            protocol: 'Heat mixture in round boiling flask, collect distillate fraction at 78.5°C using Liebig condenser.',
            blocks: JSON.stringify([
              { id: 'b1', type: 'h1', content: 'Simple Distillation of Ethanol-Water Mixture — Lab Journal' },
              { id: 'b2', type: 'callout', variant: 'warning', content: '⚠️ SAFETY: Wear splash-proof goggles & lab coat. Keep receiver vent open to atmosphere to prevent dangerous pressure buildup!' },
              { id: 'b3', type: 'h2', content: '1. Objective' },
              { id: 'b4', type: 'protocol', items: [
                { id: 'p1', text: 'Separate ethanol from aqueous solution by fractional vapor condensation.', checked: true },
                { id: 'p2', text: 'Plot liquid-vapor equilibrium thermal curve during distillation.', checked: true }
              ]},
              { id: 'b5', type: 'h2', content: '2. Apparatus Verification Checklist' },
              { id: 'b6', type: 'protocol', items: [
                { id: 'p3', text: '250 mL Round Boiling Flask', checked: true },
                { id: 'p4', text: 'Liebig Condenser with cooling hoses', checked: true },
                { id: 'p5', text: 'Thermometer (0-150°C) positioned at sidearm', checked: true },
                { id: 'p6', text: 'Receiving Erlenmeyer Flask & Bunsen Burner', checked: true },
                { id: 'p7', text: 'Anti-bumping granules (Boiling Chips)', checked: true }
              ]},
              { id: 'b7', type: 'h2', content: '3. Observations & Temperature Log' },
              { id: 'b8', type: 'table', rows: [
                ['Time (min)', 'Vapor Temp (°C)', 'Distillate (mL)', 'Visual Notes'],
                ['0 min', '22.0°C', '0.0 mL', 'Liquid mixture quiet, heat applied.'],
                ['5 min', '78.2°C', '2.5 mL', 'Vapor reaches condenser, clear distillate droplets.'],
                ['10 min', '78.5°C', '14.0 mL', 'Steady distillation of pure ethanol fraction.'],
                ['15 min', '95.0°C', '18.5 mL', 'Temperature rises; swap receiver for water fraction.']
              ]},
              { id: 'b9', type: 'h2', content: '4. Separation Principle' },
              { id: 'b10', type: 'formula', content: '\\Delta T = T_{\\text{water}} - T_{\\text{ethanol}} = 100^\\circ\\text{C} - 78.37^\\circ\\text{C} = 21.63^\\circ\\text{C}' }
            ]),
            canvasJson: JSON.stringify({
              nodes: [
                { id: '1', shape: 'roundFlask', x: 200, y: 150, w: 90, h: 120, label: 'Boiling Flask (250mL)', liquidLevel: 65, liquidColor: 'rgba(234, 179, 8, 0.45)' },
                { id: '2', shape: 'bunsenBurner', x: 215, y: 300, w: 60, h: 90, label: 'Bunsen Burner', flameOn: true },
                { id: '3', shape: 'thermometer', x: 240, y: 40, w: 20, h: 130, label: 'Thermometer (78.5°C)' },
                { id: '4', shape: 'liebigCondenser', x: 340, y: 130, w: 160, h: 50, label: 'Liebig Condenser' },
                { id: '5', shape: 'erlenmeyer', x: 530, y: 220, w: 80, h: 100, label: 'Receiving Flask', liquidLevel: 45, liquidColor: 'rgba(6, 182, 212, 0.5)' }
              ],
              edges: [
                { id: 'e1', fromNodeId: '1', fromPort: 'top', toNodeId: '4', toPort: 'left', label: 'Ethanol Vapor' },
                { id: 'e2', fromNodeId: '4', fromPort: 'right', toNodeId: '5', toPort: 'top', label: 'Purified Distillate' }
              ]
            }),
            aiInsight: 'Simple distillation of ethanol-water mixture confirmed with 94.2% recovery yield at 78.5°C equilibrium peak.',
            aiInsightUpdatedAt: new Date(),
          },
          {
            userId,
            title: 'Quantitative Acid-Base Volumetric Titration',
            subject: 'Organic Chemistry',
            status: 'mastered',
            hypothesis: 'Determination of unknown HCl concentration using 0.100 M standardized NaOH solution with Phenolphthalein.',
            protocol: 'Fill burette with 0.100M NaOH, add 3 drops Phenolphthalein to Erlenmeyer flask, titrate to faint pink endpoint.',
            blocks: JSON.stringify([
              { id: 'tb1', type: 'h1', content: 'Quantitative Volumetric Titration Journal' },
              { id: 'tb2', type: 'h2', content: '1. Neutralization Stoichiometric Equation' },
              { id: 'tb3', type: 'formula', content: '\\text{M}_{\\text{acid}} \\times \\text{V}_{\\text{acid}} = \\text{M}_{\\text{base}} \\times \\text{V}_{\\text{base}} \\implies \\text{M}_{\\text{HCl}} = \\frac{0.100 \\times 24.50}{25.00} = 0.0980 \\text{ M}' },
              { id: 'tb4', type: 'h2', content: '2. Titration Trial Volume Data' },
              { id: 'tb5', type: 'table', rows: [
                ['Trial #', 'Initial Burette (mL)', 'Final Burette (mL)', 'Net Volume (mL)', 'Endpoint Color'],
                ['Trial 1', '0.00 mL', '24.60 mL', '24.60 mL', 'Deep Pink (Over-titrated)'],
                ['Trial 2', '0.00 mL', '24.50 mL', '24.50 mL', 'Faint Pink (Exact Endpoint ✓)'],
                ['Trial 3', '0.00 mL', '24.50 mL', '24.50 mL', 'Faint Pink (Exact Endpoint ✓)']
              ]}
            ]),
            canvasJson: JSON.stringify({
              nodes: [
                { id: 't1', shape: 'burette', x: 250, y: 50, w: 40, h: 220, label: 'Burette (0.100 M NaOH)', liquidLevel: 80, liquidColor: 'rgba(239, 68, 68, 0.35)' },
                { id: 't2', shape: 'erlenmeyer', x: 230, y: 290, w: 80, h: 100, label: 'Analyte Flask (HCl + Phenolphthalein)', liquidLevel: 40, liquidColor: 'rgba(236, 72, 153, 0.4)' }
              ],
              edges: [
                { id: 'te1', fromNodeId: 't1', fromPort: 'bottom', toNodeId: 't2', toPort: 'top', label: 'Dropwise Titrant Flow' }
              ]
            }),
            aiInsight: 'Volumetric titration completed cleanly. Calculated unknown HCl concentration is 0.0980 M ± 0.0005 M.',
            aiInsightUpdatedAt: new Date(),
          },
          {
            userId,
            title: 'Cellular Respiration & Mitochondrial ETC',
            subject: 'Cellular Biology',
            status: 'Active',
            hypothesis: 'Oxidative phosphorylation yields 32-34 ATP per glucose molecule across inner mitochondrial membrane complexes.',
            protocol: 'Measure O2 consumption rates and ATP synthesis yield across Complexes I-IV in isolated mitochondria.',
            blocks: JSON.stringify([
              { id: 'cb1', type: 'h1', content: 'Mitochondrial Electron Transport Chain & ATP Synthase' },
              { id: 'cb2', type: 'formula', content: '\\text{C}_6\\text{H}_{12}\\text{O}_6 + 6\\text{O}_2 \\longrightarrow 6\\text{CO}_2 + 6\\text{H}_2\\text{O} + 32\\text{ ATP}' },
              { id: 'cb3', type: 'text', content: 'Proton pumping across Complexes I, III, and IV creates an electrochemical chemiosmotic gradient (proton motive force) driving rotational catalysis in F₀F₁ ATP synthase.' }
            ]),
            canvasJson: null,
            aiInsight: 'Oxidative phosphorylation pathway verified with 32 ATP yield per glucose molecule under aerobic conditions.',
            aiInsightUpdatedAt: new Date(),
          },
          {
            userId,
            title: 'Quantum Superposition & Hadamard Gate Simulation',
            subject: 'Quantum Physics',
            status: 'Active',
            hypothesis: 'Hadamard gate maps computational basis state |0⟩ to equal superposition state (|0⟩ + |1⟩)/√2.',
            protocol: 'Pass single photon through beam splitter, measure interference visibility on Bloch sphere.',
            blocks: JSON.stringify([
              { id: 'qb1', type: 'h1', content: 'Hadamard Quantum Gate Superposition Analysis' },
              { id: 'qb2', type: 'formula', content: 'H |0\\rangle = \\frac{|0\\rangle + |1\\rangle}{\\sqrt{2}}, \\quad H = \\frac{1}{\\sqrt{2}} \\begin{pmatrix} 1 & 1 \\\\ 1 & -1 \\end{pmatrix}' }
            ]),
            canvasJson: null,
            aiInsight: 'Hadamard gate superposition state confirmed with 99.8% quantum fidelity on Bloch sphere mapping.',
            aiInsightUpdatedAt: new Date(),
          },
          {
            userId,
            title: 'Long-Term Potentiation & Hebbian Synapses',
            subject: 'Neuroscience',
            status: 'mastered',
            hypothesis: 'High-frequency tetanic stimulation induces persistent synaptic strengthening via AMPA receptor insertion.',
            protocol: 'Apply 100 Hz tetanus to Schaffer collateral pathways, record field EPSP slope in CA1 hippocampus.',
            blocks: JSON.stringify([
              { id: 'nb1', type: 'h1', content: 'Long-Term Potentiation & Synaptic Plasticity' },
              { id: 'nb2', type: 'formula', content: '\\text{LTP} \\implies \\Delta W = \\eta \\cdot \\delta \\cdot x_i x_j \\quad \\text{("Neurons that fire together wire together")}' }
            ]),
            canvasJson: null,
            aiInsight: 'Schaffer collateral tetanic stimulation produced 185% baseline fEPSP potentiation lasting >2 hours.',
            aiInsightUpdatedAt: new Date(),
          }
        ]);
        console.log('✅ Created 5 rich demo notebooks for Dr. Eleanor Vance');
      }
      } catch (err) {
        console.warn('Experiments table query notice during seed:', err);
      }
    }
  } catch (err) {
    console.warn('Demo user seed notice:', err);
  }
}
