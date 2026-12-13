import * as T from 'three'
import { bones, buildAvatar, legLength } from './avatar-model.js'
import { colors } from './protocol.js'
import fragmentShader from './avatar.glsl?raw'
import { gestureFrame, poseGesture, flightPose } from './gestures.js'

const geometry = buildAvatar()
const plane = new T.PlaneGeometry(2.33, 2.44).rotateX(-Math.PI / 2)
const shadowMaterial = new T.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  vertexShader: `varying vec2 spot;
    void main(){spot=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader: `varying vec2 spot;
    void main(){
      vec2 d=vec2(abs(spot.x)-.135,spot.y-.036)*vec2(7.6,4.9);
      vec2 offset=spot-vec2(.14,-.12); float centre=exp(-dot(offset,offset)*3.7);
      float feet=exp(-dot(d,d)*1.26);
      gl_FragColor=vec4(.056,.029,.021,min(.95,.71*centre+.66*feet));
    }`,
})
const vertexShader = `
  attribute vec3 albedo,surface;
  uniform mat4 joints[${bones.length}];
  uniform vec3 dye;
  varying vec3 N,P,tint,local;
  flat varying float kind;
  varying float ao;
  void main(){
    mat4 transform=modelMatrix*joints[int(surface.x)];
    N=mat3(transform)*normal;
    P=(transform*vec4(position,1.)).xyz;
    tint=albedo*mix(vec3(1.),dye,surface.z);
    local=position;kind=surface.y;
    vec3 p=(joints[int(surface.x)]*vec4(position,1.)).xyz;
    ao=1.;
    if(surface.x==1.){
      ao*=.34+.66*smoothstep(.205,.365,length(p-vec3(0.,1.538,.012)));
      ao*=.47+.53*smoothstep(.092,.196,length(vec2(abs(p.x)-.257,p.z)));
      if(p.z<-.067)ao*=.36+.64*smoothstep(.14,.26,length(p-vec3(0.,1.20,-.316)));
    }else if(surface.x==2.)ao*=.42+.58*smoothstep(-.209,-.089,position.y);
    else if(surface.x>2.)ao*=.37+.63*smoothstep(.006,.105,abs(p.x));

    gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
  }`
const clamp = T.MathUtils.clamp
const pi = Math.PI
export class Avatar {
  root = new T.Group()
  joints = {}
  phase = 0
  stride = 0
  speech = 0
  mouth = 0
  blinkStart = -Infinity
  constructor(scene, environment, color) {
    const joint = (name, parent, x, y, z) => {
      const o = (this.joints[name] = new T.Object3D())
      parent?.add(o)
      o.position.set(x, y, z)
      return o
    }
    const hips = joint('hips', null, 0, 0.77, 0)
    const chest = joint('chest', hips, 0, 0, 0)
    joint('head', chest, 0, 0.77, 0.018)
    this.sides = [1, -1].map((s) => {
      const key = s === 1 ? 'left' : 'right'
      const arm = joint(key + 'Shoulder', chest, s * 0.228, 0.409, 0)
      const elbow = joint(key + 'Elbow', arm, 0, -0.252, 0)
      const hand = joint(key + 'Hand', elbow, 0, -0.265, 0)
      const thigh = joint(key + 'Thigh', hips, s * 0.113, 0, 0)
      const knee = joint(key + 'Knee', thigh, 0, -legLength, 0)
      const foot = joint(key + 'Foot', knee, 0, -legLength, 0)
      return { s, arm, elbow, hand, thigh, knee, foot }
    })
    this.rig = { chest, head: this.joints.head, sides: this.sides }
    this.uniforms = {
      joints: { value: bones.map((name) => this.joints[name].matrixWorld) },
      roomLight: { value: environment },
      dye: { value: new T.Color() },
      blink: { value: 1 },
      speech: { value: 0 },
      night: { value: 0 },
    }
    this.setColor(color)
    this.material = new T.ShaderMaterial({ uniforms: this.uniforms, vertexShader, fragmentShader })
    this.mesh = new T.Mesh(geometry, this.material)
    this.shadow = new T.Mesh(plane, shadowMaterial)
    this.shadow.position.y = 0.036
    this.root.add(this.mesh, this.shadow)
    scene.add(this.root)
  }
  setColor(color) {
    this.uniforms.dye.value.set(colors[color][1])
  }
  get height() {
    return this.look ? this.look.height / 100 : 1.77
  }
  get eyes() {
    return this.look ? this.height - 0.128 : 1.535
  }
  // Only the first human needs a network request. A late response may
  // belong to a player who left or switched back to the robot.
  async setHuman(model, remote = false) {
    this.look = model
    this.mesh.visible = !model
    this.shadow.visible = !model || !!this.figure
    if (this.figure) this.figure.group.visible = !!model
    if (!model || this.figure) return
    this.preparing ??= import('./human/character.js')
      .then(({ loadHuman }) => loadHuman(() => this.root.parent && this.look, remote))
      .then((figure) => {
        if (!figure) return
        if (!this.root.parent) {
          figure.dispose()
          return
        }
        this.figure = figure
        this.shadow.visible = this.action?.name !== 'fall'
        figure.group.visible = !!this.look
        this.root.add(figure.group)
      })
      .finally(() => {
        this.preparing = null
      })
    await this.preparing
  }
  resetPose() {
    this.stride = 0
    this.action = null
    this.blinkStart = -Infinity
    this.mouth = this.speech = 0
    this.root.rotation.set(0, 0, 0)
    this.shadow.visible = !this.look || !!this.figure
    this.figure?.gait.reset()
  }
  place({ x, z, yaw }, now) {
    const { position, rotation } = this.root
    if (this.action?.name === 'fall') {
      const pose = flightPose(now - this.action.start, this.height)
      position.set(x + pose.x, pose.y, z + pose.z)
      // Roll and tumble about the world axes regardless of the launch direction.
      rotation.set(pose.pitch, 0, pose.roll, 'XYZ')
      this.root.rotateY(yaw + pi)
      this.shadow.visible = false
      return
    }
    rotation.set(0, yaw + Math.PI, 0)
    if (this.action?.name === 'throw') {
      const age = now - this.action.start
      const delta = this.action.angle - yaw
      const weight = T.MathUtils.smoothstep(age, 0, 160) * (1 - T.MathUtils.smoothstep(age, 490, 820))
      rotation.y += weight * Math.atan2(Math.sin(delta), Math.cos(delta))
    }
    if (this.look) this.figure?.gait.travel(x - position.x, z - position.z, rotation.y)
    position.set(x, 0, z)
  }
  dispose() {
    this.figure?.dispose()
    this.material.dispose()
    this.root.removeFromParent()
  }

  // One cycle per two steps. During the stance phase the foot travels
  // backwards at ground speed. Solve hip/knee angles for each ankle target.
  pose(now, dt, distance, preview = false, level = 0) {
    const gesture = gestureFrame(this.action, now)
    const waveStart = gesture?.name === 'wave' ? this.action.start : -Infinity
    this.mouth += (this.speech - this.mouth) * (1 - Math.exp(-dt * (this.speech > this.mouth ? 32 : 19)))
    if (Math.abs(this.speech - this.mouth) < 0.012) this.mouth = this.speech
    const talking = this.speech !== this.mouth
    if (this.look) {
      const f = this.figure
      if (!f) return false
      if (this.current !== this.look) {
        f.apply(this.look)
        this.current = this.look
      }
      f.setDetail(level)
      f.materials.speech.value = this.mouth
      const age = now - this.blinkStart
      const breath = age < 1650 ? Math.sin((age * Math.PI) / 1650) ** 2 : 0
      return (
        f.gait.pose(now, dt, distance, this.root.rotation.y, waveStart, preview, breath, gesture) ||
        talking ||
        age < 1650
      )
    }
    const speed = distance / Math.max(0.001, dt)
    const amount = clamp(speed / 1.2, 0, 1)
    this.stride += (amount - this.stride) * (1 - Math.exp(-dt * 18))
    if (this.stride < 0.003) this.stride = 0
    const length = 0.54 + clamp(speed - 1.7, 0, 1.5) * 0.09
    this.phase = (this.phase + distance / (length * 2)) % 1
    const t = this.phase * 2 * pi,
      swing = Math.cos(t) * this.stride
    this.uniforms.speech.value = this.mouth
    const age = (now - waveStart) / 1000
    const wave = age < 1.46 ? Math.min(1, age * 4, (1.46 - age) * 3.9) : 0
    const raise = wave * wave * (3 - 2 * wave)
    const { hips, chest, head } = this.joints
    const sway = Math.sin(t) * this.stride
    const spread = preview ? 0.068 : length * 0.5 * this.stride * Math.abs(Math.cos(t))
    hips.position.set(0.017 * sway, 0.086 + Math.sqrt(0.686 ** 2 - spread ** 2), 0)
    if (gesture) hips.position.y -= gesture.dip
    chest.rotation.set(
      0.015 + 0.097 * this.stride,
      -0.135 * swing - 0.09 * raise,
      0.04 * sway - 0.044 * raise,
    )
    head.rotation.set(
      -0.044 - 0.085 * this.stride + 0.044 * raise,
      preview ? 0.19 : 0.085 * swing,
      preview ? -0.048 + 0.1 * raise : -0.018 * sway + 0.1 * raise,
    )
    for (const { s, arm, elbow, hand, thigh, knee, foot } of this.sides) {
      const cycle = (this.phase + (s < 0 ? 0.5 : 0)) % 1
      const lift = cycle > 0.5 ? Math.sin((cycle - 0.5) * 2 * pi) : 0
      const z = preview
        ? s * 0.068
        : length * 0.5 * this.stride * (cycle < 0.5 ? 1 - 4 * cycle : Math.cos(cycle * 2 * pi))
      const y = hips.position.y - 0.086 - lift * lift * 0.135 * this.stride
      const bend = Math.acos(clamp(Math.hypot(y, z) / (legLength * 2), 0, 1))
      thigh.rotation.set(-Math.atan2(z, y) - bend, 0, s * 0.026 - 0.024 * sway)
      knee.rotation.x = 2 * bend
      foot.rotation.set(
        -thigh.rotation.x - 2 * bend + lift * this.stride * 0.21,
        s * 0.112,
        -thigh.rotation.z,
      )
      arm.rotation.set(
        0.1 + 0.49 * swing * s + (preview ? 0.082 * s : 0),
        0,
        s * (0.178 + 0.049 * this.stride),
      )
      elbow.rotation.set(-0.219 - 0.27 * this.stride, 0, -s * 0.05)
      hand.rotation.z = 0
      hand.rotation.y = s * 0.06
      if (s === -1 && raise > 0) {
        arm.rotation.z -= 1.56 * raise
        arm.rotation.x -= 0.34 * raise
        elbow.rotation.z -= (1.16 + 0.32 * Math.sin(age * 14.5)) * raise
        hand.rotation.z = 0.25 * Math.sin(age * 14.5 + 0.51) * raise
      }
    }
    poseGesture(this.rig, gesture, false)
    hips.updateMatrixWorld(true)
    const blinkAge = now - this.blinkStart
    this.uniforms.blink.value = blinkAge < 158 ? clamp(Math.abs(blinkAge - 79) / 65, 0.12, 1) : 1
    return this.stride > 0 || !!gesture || blinkAge < 158 || talking
  }
}
